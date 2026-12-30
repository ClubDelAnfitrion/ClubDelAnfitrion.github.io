const { approved, permittedOrigin } = require('../acceso');
// Club del Anfitrión · Código de 6 dígitos por correo (EmailJS + Firebase Admin)
// Variables en Netlify: FIREBASE_SERVICE_ACCOUNT o FIREBASE_SERVICE_ACCOUNT_JSON (JSON),
// EMAILJS_PRIVATE_KEY o CDA_EMAILJS_PRIVATE_KEY, y CODIGO_SECRET (texto largo al azar).
const crypto = require('crypto');
const admin = require('firebase-admin');

const E = process.env;
const FIREBASE_ACCOUNT = E.FIREBASE_SERVICE_ACCOUNT || E.FIREBASE_SERVICE_ACCOUNT_JSON;
const SERVICE_ID = E.EMAILJS_SERVICE_ID || 'service_9erujyh';
const TEMPLATE_ID = E.EMAILJS_CODE_TEMPLATE_ID || 'template_xm7mw9g';
const PUBLIC_KEY = E.EMAILJS_PUBLIC_KEY || 'MgfqJouhVvsy4VAab';
const EMAILJS_PRIVATE_KEY = E.EMAILJS_PRIVATE_KEY || E.CDA_EMAILJS_PRIVATE_KEY;
const ADMIN_EMAIL = (E.ADMIN_EMAIL || 'clubdelanfitrion@gmail.com').toLowerCase();
// Las cuentas creadas antes de esta fecha (y con perfil completo) no tienen que ingresar código.
const CORTE = Date.parse(E.CDA_FECHA_CORTE || '2026-12-14T00:00:00-03:00');
const ORIGENES = (E.ORIGENES || 'https://clubdelanfitrion.com.ar,https://www.clubdelanfitrion.com.ar').split(',');

const VIGENCIA = 10 * 60 * 1000, ESPERA = 60 * 1000, HORA = 3600 * 1000;
const MAX_ENVIOS_HORA = 5, MAX_INTENTOS = 5;

function db() {
  if (!admin.apps.length) {
    const cuenta = FIREBASE_ACCOUNT ? JSON.parse(FIREBASE_ACCOUNT)
      : { projectId: E.FIREBASE_PROJECT_ID, clientEmail: E.FIREBASE_CLIENT_EMAIL, privateKey: (E.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n') };
    admin.initializeApp({ credential: admin.credential.cert(cuenta) });
  }
  return admin.firestore();
}
const hash = (uid, fin, code) => crypto.createHmac('sha256', E.CODIGO_SECRET).update(`${uid}:${fin}:${code}`).digest('hex');
class Fallo extends Error { constructor(msg, status = 400, extra = {}) { super(msg); this.status = status; this.extra = extra; } }

async function enlaceRecuperacion(email) {
  const fallback = new URL('https://clubdelanfitrion.com.ar/acceso.html?modo=recuperar');
  try {
    const firebaseLink = new URL(await admin.auth().generatePasswordResetLink(email));
    const code = firebaseLink.searchParams.get('oobCode');
    if (firebaseLink.searchParams.get('mode') !== 'resetPassword' || !code) return fallback.href;
    // El código de recuperación viaja en el fragmento para evitar registros en el hosting.
    const link = new URL('/acceso.html', fallback);
    link.hash = new URLSearchParams({ mode: 'resetPassword', oobCode: code });
    return link.href;
  } catch (error) {
    console.warn('[codigo] No se pudo generar el enlace directo de recuperación:', error.code);
    return fallback.href;
  }
}

async function enviar(email, nombre, code, fin) {
  const motivos = {
    cuenta: 'verificar tu cuenta',
    cambio: 'confirmar el cambio de tus datos',
    sesion: `verificar el inicio de sesión de tu cuenta (${email})`,
  };
  const motivo = motivos[fin];
  const resetUrl = fin === 'sesion' ? await enlaceRecuperacion(email) : '';
  const securityNotice = resetUrl
    ? 'Si no solicitaste este código, es posible que otra persona conozca tu contraseña. Restablecela desde el Club: ' + resetUrl
    : 'Si no lo pediste, ignorá este correo.';
  const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      service_id: SERVICE_ID, template_id: TEMPLATE_ID, user_id: PUBLIC_KEY, accessToken: EMAILJS_PRIVATE_KEY,
      template_params: {
        to_email: email, user_email: email, to_name: nombre, codigo: code, motivo, reset_url: resetUrl,
        email_titulo: `Tu código de Club del Anfitrión: ${code}`,
        email_mensaje: `Usá el código ${code} para ${motivo}. Vence en 10 minutos y sirve una sola vez. ${securityNotice}`
      }
    })
  });
  if (!r.ok) { console.error('[emailjs] Error de envío:', r.status); throw new Fallo('No pudimos enviar el correo. Intentá nuevamente en unos minutos.', 502); }
}

exports.handler = async (event) => {
  const origin = event.headers.origin || '';
  const headers = {
    'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin',
    'Access-Control-Allow-Origin': ORIGENES.includes(origin) || permittedOrigin(origin) ? origin : ORIGENES[0],
    'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS'
  };
  const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Método no permitido.' });
  try {
    if (!(FIREBASE_ACCOUNT || E.FIREBASE_PRIVATE_KEY) || !E.CODIGO_SECRET || !EMAILJS_PRIVATE_KEY) throw new Fallo('El servicio de códigos todavía no está configurado.', 500);
    const store = db();
    const token = (event.headers.authorization || '').replace(/^Bearer /, '');
    let identidad;
    try { identidad = await admin.auth().verifyIdToken(token, true); }
    catch { throw new Fallo('Tu sesión venció. Iniciá sesión de nuevo.', 401); }

    const { uid, auth_time: authTime } = identidad;
    const { accion, finalidad, codigo, solicitud, proof } = JSON.parse(event.body || '{}');
    const fin = ['cambio', 'sesion'].includes(finalidad) ? finalidad : 'cuenta';
    const verifiedSession = identidad.firebase?.sign_in_provider === "google.com" || identidad.cda_email_otp === true;
    const conClave = identidad.firebase?.sign_in_provider === 'password';
    const user = await admin.auth().getUser(uid);
    if (!user.email) throw new Fallo('La cuenta no tiene un correo habilitado.');
    if (fin === "cambio" && (!user.emailVerified || !verifiedSession || !Number.isFinite(authTime))) throw new Fallo("Confirmá tu inicio de sesión para cambiar tus datos.", 403);
    if (fin === 'sesion' && (!conClave || !user.emailVerified)) {
      throw new Fallo('Volvé a ingresar con tu correo y contraseña.', 403);
    }
    const autorizaSesion = conClave && (fin === 'sesion' || (fin === 'cuenta' && solicitud !== undefined));
    if (autorizaSesion && (typeof solicitud !== 'string' || !/^[a-f0-9-]{36}$/.test(solicitud))) {
      throw new Fallo('Volvé a pedir el código desde esta pestaña.');
    }
    const vinculacion = autorizaSesion || fin === 'cambio'
      ? hash(uid, fin, JSON.stringify([authTime, user.email, solicitud]))
      : '';
    const ref = store.collection('codigos_verificacion').doc(uid);
    const now = Date.now();

    if (accion === 'estado') {
      let verificado = user.emailVerified;
      if (!verificado && user.email?.toLowerCase() !== ADMIN_EMAIL && Date.parse(user.metadata.creationTime) < CORTE) {
        const p = (await store.collection('usuarios').doc(uid).get()).data();
        if (p?.dni && p?.telefono) { await admin.auth().updateUser(uid, { emailVerified: true }); verificado = true; }
      }
      const d = (await ref.get()).data() || {};
      const pendiente = !!d.hash && d.finalidad === fin && (d.vinculacion || '') === vinculacion && d.vence > now;
      return reply(200, { verificado, pendiente, retryAfterMs: Math.max(0, (d.enviadoEn || 0) + ESPERA - now) });
    }

    if (accion === 'enviar') {
      if (fin !== 'cambio' && !approved(proof, identidad, origin, fin === 'sesion' ? 'login' : undefined)) {
        throw new Fallo('Venció la verificación. Cerrá sesión y volvé a ingresar para pedir un código.', 403);
      }
      if (fin === 'cuenta' && user.emailVerified) return reply(200, { verificado: true });
      // La transacción reserva el envío para que dos clics simultáneos no manden dos correos.
      const code = await store.runTransaction(async (tx) => {
        const d = (await tx.get(ref)).data() || {};
        const wait = (d.enviadoEn || 0) + ESPERA - now;
        if (wait > 0) throw new Fallo('Esperá un momento antes de pedir otro código.', 429, { retryAfterMs: wait });
        const envios = (d.envios || []).filter((t) => t > now - HORA);
        if (envios.length >= MAX_ENVIOS_HORA) throw new Fallo('Pediste demasiados códigos. Probá de nuevo en una hora.', 429, { retryAfterMs: envios[0] + HORA - now });
        let c;
        do c = String(crypto.randomInt(0, 1000000)).padStart(6, '0'); while (hash(uid, fin, c) === d.hash);
        tx.set(ref, { hash: hash(uid, fin, c), finalidad: fin, vinculacion, vence: now + VIGENCIA, intentos: 0, enviadoEn: now, envios: [...envios, now], cambioHasta: 0, cambioAuthTime: null });
        return c;
      });
      try { await enviar(user.email, user.displayName || user.email.split('@')[0], code, fin); }
      catch (e) {
        await store.runTransaction(async (tx) => {
          const d = (await tx.get(ref)).data();
          if (d?.enviadoEn === now && d.hash === hash(uid, fin, code)) {
            tx.update(ref, { enviadoEn: 0, hash: '' });
          }
        });
        throw e;
      }
      return reply(200, { enviado: true, retryAfterMs: ESPERA });
    }

    if (accion === 'verificar') {
      if (!/^\d{6}$/.test(codigo || '')) throw new Fallo('El código tiene 6 dígitos.');
      const error = await store.runTransaction(async (tx) => {
        const d = (await tx.get(ref)).data();
        if (!d?.hash || d.finalidad !== fin || (d.vinculacion || '') !== vinculacion || d.vence <= now) return 'El código venció o corresponde a otro inicio de sesión. Pedí uno nuevo.';
        if (d.intentos >= MAX_INTENTOS) return 'Demasiados intentos. Pedí un código nuevo.';
        if (!crypto.timingSafeEqual(Buffer.from(d.hash), Buffer.from(hash(uid, fin, codigo)))) {
          tx.update(ref, { intentos: d.intentos + 1 });
          return 'El código no es correcto. Revisá el último correo que te llegó.';
        }
        tx.update(ref, {
          hash: '', vence: 0, cambioHasta: fin === 'cambio' ? now + VIGENCIA : 0,
          cambioAuthTime: fin === 'cambio' ? authTime : null,
          ...(autorizaSesion && { enviadoEn: 0 }),
        });
        return null;
      });
      if (error) throw new Fallo(error);
      if (fin === 'cuenta') await admin.auth().updateUser(uid, { emailVerified: true });
      if (autorizaSesion) {
        const tokenSesion = await admin.auth().createCustomToken(uid, { cda_email_otp: true });
        return reply(200, { verificado: true, tokenSesion });
      }
      return reply(200, { verificado: true });
    }
    throw new Fallo('Acción no válida.');
  } catch (e) {
    if (!(e instanceof Fallo)) console.error('[codigo]', e);
    return reply(e.status || 500, { error: e instanceof Fallo ? e.message : 'No pudimos completar la operación.', ...(e.extra || {}) });
  }
};
