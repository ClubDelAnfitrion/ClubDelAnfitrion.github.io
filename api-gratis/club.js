
const { createHash, randomBytes } = require('node:crypto');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');
const { HttpsError, validIdentity } = require('./operaciones');
const { session, documentId } = require('./pedidos');

const db = getFirestore();
const stamp = () => FieldValue.serverTimestamp();
const fail = (code, message) => { throw new HttpsError(code, message); };
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const digits = value => typeof value === 'string' ? value.replace(/\D/g, '') : '';
const label = (value, maximum) => typeof value === 'string' ? value.trim().slice(0, maximum) : '';

function requestId(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) {
    fail('invalid-argument', 'No pudimos identificar la solicitud. Recargá e intentá de nuevo.');
  }
  return value.toLowerCase();
}

async function redeem(request) {
  const uid = session(request);
  const input = request.data || {};
  const rewardId = documentId(input.premioId);
  const operation = db.collection('canjes_solicitudes').doc(hash([uid, requestId(input.clientRequestId)]));
  const profileRef = db.collection('usuarios').doc(uid);
  const currentRef = db.collection('premios_canje').doc(rewardId);
  const legacyRef = db.collection('canjes').doc(rewardId);
  const code = randomBytes(8).toString('hex').toUpperCase();
  const voucherRef = db.collection('vouchers_canje').doc(code);
  const movementRef = db.collection('movimientos_puntos').doc('canje_' + operation.id);
  return db.runTransaction(async tx => {
    const previous = await tx.get(operation);
    if (previous.exists) {
      const saved = previous.data();
      if (saved.premioId !== rewardId) fail('already-exists', 'Esa solicitud ya se usó para otro premio.');
      return { ok: true, codigo: saved.codigo, titulo: saved.titulo, duplicate: true };
    }
    const [profileDoc, primary, legacy] = await tx.getAll(profileRef, currentRef, legacyRef);
    const profile = profileDoc.data() || {};
    const reward = (primary.exists ? primary : legacy).data();
    const title = label(reward?.titulo || reward?.nombre, 160);
    const cost = Number(reward?.puntosNecesarios);
    const balance = Number(profile.puntos);
    const name = [label(profile.nombre, 100), label(profile.apellido, 100)].filter(Boolean).join(' ');
    const dni = digits(profile.dni);
    if (!validIdentity(dni) || digits(profile.telefono).length < 8 || !name) {
      fail('failed-precondition', 'Completá tu perfil antes de canjear un premio.');
    }
    if (!title || reward.disponible === false || reward.activo === false || !Number.isSafeInteger(cost) || cost <= 0) {
      fail('failed-precondition', 'Ese premio ya no está disponible.');
    }
    if (!Number.isSafeInteger(balance) || balance < cost) fail('failed-precondition', 'Todavía no tenés puntos suficientes.');
    tx.create(voucherRef, { uid, premioId: rewardId, titulo: title, codigo: code, puntosNecesarios: cost, nombre: name, dni, usado: false, creadoEn: stamp() });
    tx.create(movementRef, { uid, tipo: 'canje', puntos: -cost, premioId: rewardId, titulo: title, voucherId: code, creadoEn: stamp() });
    tx.update(profileRef, { puntos: balance - cost, actualizadoEn: stamp() });
    tx.create(operation, { uid, premioId: rewardId, codigo: code, titulo: title, creadoEn: stamp() });
    return { ok: true, codigo: code, titulo: title };
  });
}

function pastExpiry(value, now) {
  if (value == null || value === '') return false;
  const ms = typeof value.toMillis === 'function' ? value.toMillis() :
    typeof value === 'string' ? Date.parse(value.length === 10 ? value + 'T23:59:59.999-03:00' : value) : NaN;
  if (!Number.isFinite(ms)) fail('failed-precondition', 'El voucher tiene un vencimiento que requiere revisión.');
  return ms <= now;
}

async function useVoucher(request) {
  const operator = session(request, true);
  const { codigo, consumir } = request.data || {};
  if (typeof codigo !== 'string' || !/^[A-Za-z0-9_-]{3,70}$/.test(codigo.trim()) || typeof consumir !== 'boolean') {
    fail('invalid-argument', 'Ingresá un código de voucher válido.');
  }
  const raw = codigo.trim();
  const collection = db.collection('vouchers_canje');
  return db.runTransaction(async tx => {
    const options = [...new Set([raw, raw.toUpperCase()])];
    const results = await tx.get(collection.where('codigo', 'in', options).limit(2));
    if (results.size > 1) fail('failed-precondition', 'Hay más de un voucher con ese código. Revisalo desde administración.');
    if (results.empty) fail('not-found', 'No encontramos ese voucher.');
    const voucher = results.docs[0];
    const value = voucher.data();
    if (value.usado || value.estado === 'usado' || value.estado === 'cancelado' || value.estado === 'vencido') {
      fail('failed-precondition', 'El voucher ya se utilizó o dejó de estar activo.');
    }
    if (pastExpiry(value.vence ?? value.fechaVencimiento, Date.now())) fail('failed-precondition', 'Ese voucher está vencido.');
    let name = label(value.nombre, 200);
    let dni = digits(value.dni);
    if ((!name || !dni) && value.uid) {
      const user = (await tx.get(db.collection('usuarios').doc(documentId(value.uid)))).data() || {};
      name ||= [label(user.nombre, 100), label(user.apellido, 100)].filter(Boolean).join(' ');
      dni ||= digits(user.dni);
    }
    if (!name || !validIdentity(dni)) fail('failed-precondition', 'Faltan los datos del socio. Revisá el voucher antes de registrar la entrega.');
    if (consumir) {
      tx.update(voucher.ref, { usado: true, estado: 'usado', usadoEn: stamp(), usadoPor: operator });
      tx.create(db.collection('auditoria_admin').doc(), { voucherId: voucher.id, operador: operator, accion: 'entregar_premio', creadoEn: stamp() });
    }
    return { ok: true, codigo: value.codigo, titulo: label(value.titulo, 160) || 'Premio', nombre: name, dni, usado: consumir };
  });
}

function reservationDate(date, hour) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof hour !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hour)) return NaN;
  const calendar = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(calendar.getTime()) || calendar.toISOString().slice(0, 10) !== date) return NaN;
  return Date.parse(date + 'T' + hour + ':00-03:00');
}

async function createReservation(request) {
  const uid = request.auth ? session(request) : null;
  const input = request.data || {};
  const nombre = label(input.nombre, 100);
  const telefono = digits(input.telefono);
  const { fecha, horario, personas } = input;
  const mesaId = input.mesaId == null || input.mesaId === '' ? null : documentId(input.mesaId);
  const time = reservationDate(fecha, horario);
  if (nombre.length < 2 || telefono.length < 8 || telefono.length > 16 || !Number.isSafeInteger(personas) || personas < 1 || personas > 40 || !Number.isFinite(time)) {
    fail('invalid-argument', 'Revisá el nombre, teléfono, fecha, horario y cantidad de personas.');
  }
  const id = requestId(input.clientRequestId);
  const fingerprint = hash([nombre, telefono, fecha, horario, personas, mesaId]);
  const reservation = db.collection('reservas').doc(hash(['solicitud', id]));
  const duplicate = db.collection('reservas_solicitudes').doc(hash([telefono, fecha, horario, mesaId]));
  return db.runTransaction(async tx => {
    const found = await tx.get(reservation);
    if (found.exists) {
      if (found.data().solicitudHash !== fingerprint) fail('already-exists', 'Esa solicitud ya se usó con otros datos.');
      return { ok: true, duplicate: true };
    }
    const repeated = await tx.get(duplicate);
    if (repeated.exists && repeated.data().solicitudHash === fingerprint) return { ok: true, duplicate: true };
    if (repeated.exists) fail('already-exists', 'Ya recibimos una solicitud con ese teléfono para ese horario y mesa. Si necesitás cambiarla, contactanos por WhatsApp.');
    if (time <= Date.now()) fail('invalid-argument', 'Elegí un horario futuro. Los horarios son de Córdoba.');
    const tables = db.collection('mesas');
    let mesaNombre = null;
    if (mesaId) {
      const table = (await tx.get(tables.doc(mesaId))).data();
      mesaNombre = label(table?.nombre || table?.titulo, 120);
      if (!mesaNombre || table.disponible === false) fail('failed-precondition', 'Esa mesa ya no está disponible. Elegí otra.');
      const capacity = Number(table.capacidadMax ?? table.capacidad);
      if (capacity > 0 && personas > capacity) fail('failed-precondition', 'La mesa no admite esa cantidad de personas.');
    } else if (!(await tx.get(tables.limit(1))).empty) {
      fail('failed-precondition', 'Elegí una mesa o sector.');
    }
    tx.create(reservation, { nombre, telefono, personas, fecha, horario, mesaId, mesaNombre, uid, estado: 'pendiente', solicitudHash: fingerprint, creadoEn: stamp() });
    tx.create(duplicate, { solicitudHash: fingerprint, creadoEn: stamp() });
    return { ok: true };
  });
}

module.exports = { cdaRedeemReward: redeem, cdaUseVoucher: useVoucher, cdaCreateReservation: createReservation };

