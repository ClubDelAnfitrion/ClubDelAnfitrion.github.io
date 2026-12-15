const { createHash } = require('node:crypto');
const { getAuth } = require('firebase-admin/auth');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const db = getFirestore();
const auth = getAuth();
const logger = console;
const cooldownMs = 120_000;
const timeoutSeconds = 30;

class HttpsError extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

async function requireUser(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Iniciá sesión para continuar.');
  let user;
  try {
    user = await auth.getUser(request.auth.uid);
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    throw new HttpsError('unauthenticated', 'Volvé a iniciar sesión.');
  }
  if (user.disabled || !user.email) {
    throw new HttpsError('failed-precondition', 'La cuenta no tiene un correo habilitado.');
  }
  return user;
}

function verificationState(data = {}, now = Date.now()) {
  return {
    retryAfterMs: Math.max(0, (data.nextAt || 0) - now),
    sent: data.sent === true,
  };
}

exports.cdaVerificationEmailJs = async (request) => {
  const user = await requireUser(request);
  if (user.emailVerified) {
    throw new HttpsError('failed-precondition', 'Tu correo ya está verificado.');
  }
  const { action, origin } = request.data || {};
  const key = createHash('sha256').update(user.email.trim().toLowerCase()).digest('hex');
  const ref = db.collection('cda_verification_throttle').doc(key);

  if (action === 'status') return verificationState((await ref.get()).data());
  if (action !== 'send') throw new HttpsError('invalid-argument', 'Acción inválida.');

  // The transaction is committed before contacting EmailJS. A second tab,
  // device or concurrent function instance sees the same reservation.
  const reserved = await db.runTransaction(async (transaction) => {
    const data = (await transaction.get(ref)).data();
    const now = Date.now();
    const state = verificationState(data, now);
    if (state.retryAfterMs > 0) {
      throw new HttpsError('resource-exhausted', 'Esperá antes de reenviar el correo.', state);
    }
    const nextAt = now + cooldownMs + timeoutSeconds * 1000;
    transaction.set(ref, { nextAt, sent: state.sent });
    return { nextAt, sent: state.sent };
  });

  try {
    const link = new URL(await auth.generateEmailVerificationLink(user.email));
    const code = link.searchParams.get('oobCode');
    if (link.searchParams.get('mode') !== 'verifyEmail' || !code) {
      throw new Error('unexpected-verification-link');
    }
    const verificationOrigin = ['club', 'catalogo'].includes(origin) ? origin : '';
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        service_id: 'service_9erujyh',
        template_id: 'template_xm7mw9g',
        user_id: 'MgfqJouhVvsy4VAab',
        accessToken: process.env.CDA_EMAILJS_PRIVATE_KEY,
        template_params: {
          to_email: user.email,
          verification_code: encodeURIComponent(code),
          origin: verificationOrigin,
        },
      }),
    });
    if (!response.ok) throw new Error('emailjs-http-' + response.status);
  } catch (error) {
    // A transport timeout can happen after EmailJS accepted the request.
    // Keep the reservation so retries cannot cause back-to-back email.
    logger.warn('Fallo al solicitar el correo de verificación', {
      code: error.code || error.name,
      providerStatus: /^emailjs-http-\d{3}$/.test(error.message) ? error.message : undefined,
    });
    throw new HttpsError(
      'unavailable',
      'No pudimos confirmar el envío. Esperá el contador para volver a intentar.',
      verificationState(reserved),
    );
  }

  const sent = { nextAt: Date.now() + cooldownMs, sent: true };
  try {
    await ref.update(sent);
  } catch (error) {
    // The email already went out and the original reservation is in force.
    logger.warn('No se pudo extender la reserva de envío', { code: error.code || error.name });
  }
  return verificationState(sent);
};

const profileLimits = {
  nombre: 100,
  apellido: 100,
  dni: 11,
  telefono: 30,
  direccion: 200,
  localidad: 100,
  nacimiento: 10,
  fotoUrl: 2000,
};

function normalizePhone(value) {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('54')) digits = digits.slice(2);
  if (digits.startsWith('9')) digits = digits.slice(1);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(-10);
}

function validIdentity(value) {
  if (/^\d{7,8}$/.test(value)) return true;
  if (!/^\d{11}$/.test(value)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const check = 11 - weights.reduce((sum, weight, i) => sum + weight * Number(value[i]), 0) % 11;
  return Number(value[10]) === (check === 11 ? 0 : check === 10 ? 9 : check);
}

function readProfileInput(input) {
  const fields = {};
  for (const [name, limit] of Object.entries(profileLimits)) {
    if (!Object.hasOwn(input, name)) continue;
    const value = input[name];
    if (typeof value !== 'string' || value.trim().length > limit) {
      throw new HttpsError('invalid-argument', 'Revisá los datos de tu perfil.');
    }
    fields[name] = value.trim();
  }
  if (!fields.nombre || !fields.apellido || !validIdentity(fields.dni || '') ||
      (fields.telefono || '').replace(/\D/g, '').length < 8) {
    throw new HttpsError('invalid-argument', 'Completá el nombre, apellido, DNI o CUIT y teléfono.');
  }
  const date = fields.nacimiento;
  if (date) {
    const timestamp = Date.parse(date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(timestamp) ||
        new Date(timestamp).toISOString().slice(0, 10) !== date ||
        date < '1900-01-01' || date > new Date().toISOString().slice(0, 10)) {
      throw new HttpsError('invalid-argument', 'Revisá tu fecha de nacimiento.');
    }
  }
  if (fields.fotoUrl && (!URL.canParse(fields.fotoUrl) || new URL(fields.fotoUrl).protocol !== 'https:')) {
    throw new HttpsError('invalid-argument', 'La URL de tu foto debe usar HTTPS.');
  }
  return fields;
}

function profileKeys(data) {
  const keys = [];
  if (typeof data.email === 'string' && data.email) {
    const email = data.email.trim().toLowerCase();
    keys.push('mail_' + email.replaceAll('/', '%2F'));
  }
  if (typeof data.dni === 'string' && data.dni) keys.push('dni_' + data.dni);
  if (typeof data.telefono === 'string' && data.telefono) {
    keys.push('tel_' + normalizePhone(data.telefono));
  }
  return keys;
}

// This callable was already referenced by the four-page project. It writes
// only the profile fields accepted by those forms and keeps the lookup atomic.
exports.cdaSaveMemberProfile = async (request) => {
  const user = await requireUser(request);
  const input = request.data;
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpsError('invalid-argument', 'Revisá los datos de tu perfil.');
  }
  const fields = readProfileInput(input);
  const profiles = db.collection('usuarios');
  const profileRef = profiles.doc(user.uid);
  const lookup = db.collection('usuarios_lookup');
  const email = user.email.trim().toLowerCase();
  const nextKeys = profileKeys({ ...fields, email });

  await db.runTransaction(async (transaction) => {
    const profile = await transaction.get(profileRef);
    const token = request.auth.token;
    const inicioVerificado = token?.firebase?.sign_in_provider === 'google.com' || token?.cda_email_otp === true;
    if (!inicioVerificado && (profile.exists || user.emailVerified)) {
      throw new HttpsError('failed-precondition', 'Confirmá el inicio de sesión con el código enviado a tu correo.');
    }
    const existing = profile.data() || {};
    const normalizeIdentity = (key, value) => key === "telefono" || key === "dni" ? String(value ?? "").replace(/\D/g, "") : String(value ?? "").trim();
    const needsConfirmation = ["nombre", "apellido", "dni", "telefono"].some(key => {
      const old = normalizeIdentity(key, existing[key]);
      return old && old !== normalizeIdentity(key, fields[key]);
    });
    let confirmation;
    if (needsConfirmation) {
      if (!user.emailVerified || !inicioVerificado) throw new HttpsError("permission-denied", "Confirmá tu sesión para modificar estos datos.");
      confirmation = db.collection("codigos_verificacion").doc(user.uid);
      const proof = (await transaction.get(confirmation)).data();
      if (!Number.isFinite(proof?.cambioHasta) || proof.cambioHasta <= Date.now() || proof.cambioAuthTime !== token.auth_time) {
        throw new HttpsError("failed-precondition", "Confirmá el cambio de tus datos con el código de tu correo.");
      }
    }
    const oldKeys = profileKeys(existing).filter((key) => !nextKeys.includes(key));
    const nextRefs = nextKeys.map((key) => lookup.doc(key));
    const oldRefs = oldKeys.map((key) => lookup.doc(key));
    const claims = await transaction.getAll(...nextRefs, ...oldRefs);
    const occupied = claims.slice(0, nextRefs.length).some(
      (claim) => claim.exists && claim.get('uid') !== user.uid,
    );
    const matches = await Promise.all([
      transaction.get(profiles.where('dni', '==', fields.dni).limit(2)),
      transaction.get(profiles.where('telefono', '==', fields.telefono).limit(2)),
    ]);
    if (occupied || matches.some((result) => result.docs.some((match) => match.id !== user.uid))) {
      throw new HttpsError('already-exists', 'El DNI o teléfono ya está asociado a otra cuenta.');
    }

    if (confirmation) transaction.update(confirmation, { cambioHasta: 0, cambioAuthTime: null });
    transaction.set(profileRef, {
      ...fields,
      email,
      perfilCompleto: true,
      actualizadoEn: FieldValue.serverTimestamp(),
      ...(!profile.exists && { creadoEn: FieldValue.serverTimestamp() }),
    }, { merge: true });
    for (const ref of nextRefs) transaction.set(ref, { uid: user.uid }, { merge: true });
    for (const claim of claims.slice(nextRefs.length)) {
      if (claim.get('uid') === user.uid) transaction.delete(claim.ref);
    }
  });

  return { ok: true };
};

exports.HttpsError = HttpsError;
exports.validIdentity = validIdentity;
