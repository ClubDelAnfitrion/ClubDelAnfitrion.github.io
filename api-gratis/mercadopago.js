const { createHash, createHmac, timingSafeEqual } = require('node:crypto');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { session, register, cancellationChanges, recordPoints, updatePublicStatus } = require('./pedidos');
const { transition, response } = require('./estados');
const { HttpsError } = require('./operaciones');
const db = getFirestore();
const invalid = (message) => {
  throw new HttpsError('failed-precondition', message);
};
const orders = db.collection('pedidos');
const waiting = (p) => p.metodoPago === 'mercadopago' && ['pendiente', 'in_process'].includes(p.estado_pago);

async function api(path, method = 'GET', body, key) {
  const res = await fetch('https://api.mercadopago.com/v1/payments' + path, {
    method,
    signal: AbortSignal.timeout(9000),
    headers: {
      Authorization: 'Bearer ' + process.env.MP_ACCESS_TOKEN,
      'Content-Type': 'application/json',
      ...(key && { 'X-Idempotency-Key': key }),
    },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) {
    const error = new Error('MP ' + res.status);
    error.definitive = [400, 401, 403, 422].includes(res.status);
    throw error;
  }
  return res.json();
}
function verify(p, ref, mp) {
  if (
    !mp?.id ||
    mp.external_reference !== ref.id ||
    mp.currency_id !== 'ARS' ||
    String(mp.collector_id) !== process.env.MP_COLLECTOR_ID ||
    mp.live_mode !== (process.env.MP_LIVE_MODE === 'true') ||
    Math.round(Number(mp.transaction_amount) * 100) !== Math.round(p.total * 100) ||
    (p.mp_id && p.mp_id !== String(mp.id))
  )
    invalid('El pago no coincide con el pedido.');
}
// Solo recibe datos leídos por el servidor con la credencial del comercio.
async function settle(ref, mp) {
  const result = await db.runTransaction(async (tx) => {
    const p = (await tx.get(ref)).data();
    if (!p || p.metodoPago !== 'mercadopago') invalid('Pedido no disponible.');
    if (mp) verify(p, ref, mp);
    if (!waiting(p)) return response(p);
    const status = mp?.status || 'rejected';
    const changes = mp ? { mp_id: String(mp.id), mp_medio: mp.payment_method_id || '' } : {};
    if (status === 'approved') {
      const [profile, config, movement] = await tx.getAll(
        db.doc('usuarios/' + p.uid),
        db.doc('settings/puntos'),
        db.doc('movimientos_puntos/pedido_' + ref.id),
      );
      Object.assign(changes, {
        estado_pago: 'aprobado',
        estado: 'confirmado',
        pagoEstado: 'pagado',
        pagoConfirmadoEn: FieldValue.serverTimestamp(),
        correo_pendiente: true,
        puntosAcreditados: movement.exists
          ? movement.get('puntos')
          : recordPoints(tx, profile, config, ref, p.total),
      });
      const fees = (mp.fee_details || []).filter((f) => f.fee_payer === 'collector');
      if (fees.length)
        tx.set(db.doc('comisiones/' + ref.id), {
          importe: fees.reduce((sum, f) => sum + Number(f.amount), 0),
        });
    } else if (['rejected', 'cancelled'].includes(status)) {
      Object.assign(
        changes,
        await cancellationChanges(tx, p, status === 'cancelled' ? 'Pago cancelado' : 'Pago rechazado'),
        { estado_pago: 'rechazado', pagoEstado: 'rechazado', estado: 'cancelado' },
      );
    } else {
      changes.estado_pago = status === 'pending' ? 'pendiente' : 'in_process';
    }
    if (changes.estado) {
      tx.delete(db.doc('cda_intentos/' + p.uid));
      updatePublicStatus(tx, p, changes.estado);
    }
    if (changes.estado_pago !== p.estado_pago || changes.mp_id !== p.mp_id)
      tx.update(ref, transition(p, changes, 'mercadopago'));
    return response({ ...p, ...changes });
  });
  if (result.estado_pago === 'aprobado') {
    try {
      await require('./correo').notify(ref, 'compra', 'mercadopago');
    } catch {
      console.warn('Revisar comprobante', ref.id);
    }
  }
  return result;
}
async function reconcile(ref, cancel = false) {
  const p = (await ref.get()).data();
  if (!waiting(p)) return response(p);
  const id =
    p.mp_id ||
    (await api('/search?external_reference=' + ref.id)).results?.find((r) => r.external_reference === ref.id)
      ?.id;
  if (!id) {
    if (Date.now() - p.creadoEn.toMillis() > 1800000) console.warn('Conciliar intento sin respuesta', ref.id);
    return response(p);
  } // resultado incierto: no generar otro cobro
  const payment = await api('/' + id);
  verify(p, ref, payment);
  if (cancel && ['pending', 'in_process'].includes(payment.status)) {
    try {
      await api('/' + id, 'PUT', { status: 'cancelled' }, 'cancel-' + ref.id);
    } catch {}
    return settle(ref, await api('/' + id));
  }
  return settle(ref, payment);
}
// Verificar al vendedor antes de reservar stock o crear un pago real.
async function verifySeller() {
  const env = process.env;
  if (!['false', 'true'].includes(env.MP_LIVE_MODE)) invalid('Falta configurar el modo de pago.');
  if (env.MP_LIVE_MODE !== 'true') return;
  if (!env.MP_NOTIFICATION_URL?.startsWith('https://') || !env.EMAILJS_ORDER_TEMPLATE_ID ||
      !(env.EMAILJS_PRIVATE_KEY || env.CDA_EMAILJS_PRIVATE_KEY))
    invalid('Falta configurar los avisos. Podés reservar y pagar en el local.');
  let seller;
  try {
    const res = await fetch('https://api.mercadopago.com/users/me', {
      headers: { Authorization: 'Bearer ' + env.MP_ACCESS_TOKEN },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) seller = await res.json();
  } catch {
    // No registrar la respuesta ni el token del vendedor.
  }
  if (!seller?.id || String(seller.id) !== env.MP_COLLECTOR_ID || seller.site_id !== 'MLA' ||
      seller.tags?.includes('test_user'))
    invalid('No pudimos verificar la cuenta del comercio. Podés reservar y pagar en el local.');
}
async function processPayment(request) {
  const uid = session(request);
  const {
    clientRequestId: key,
    action,
    token,
    payment_method_id,
    issuer_id,
    installments,
    payer,
  } = request.data || {};
  if (typeof key !== 'string' || !/^[a-f0-9-]{36}$/i.test(key)) invalid('Identificador inválido.');
  const ref = orders.doc(
    'cda_' +
      createHash('sha256')
        .update(JSON.stringify([uid, false, key]))
        .digest('hex')
        .slice(0, 32),
  );
  const prev = (await ref.get()).data();
  if (prev) {
    if (prev.uid !== uid || (!action && prev.metodoPago !== 'mercadopago')) invalid('Pedido no disponible.');
    return reconcile(ref, action === 'cancel');
  }
  if (action)
    throw new HttpsError(
      'not-found',
      'No encontramos ese pedido. Revisá tus compras antes de volver a confirmar.',
    );
  if (!process.env.MP_ACCESS_TOKEN || !process.env.MP_COLLECTOR_ID || !process.env.MP_WEBHOOK_SECRET)
    invalid('El pago online aún no está habilitado. Podés reservar y pagar en el local.');
  if (
    typeof token !== 'string' ||
    !/^[\w-]{8,256}$/.test(token) ||
    !/^\w{1,48}$/.test(payment_method_id || '') ||
    typeof payment_method_id !== 'string' ||
    payment_method_id === 'account_money' ||
    !Number.isInteger(installments) ||
    installments < 1 ||
    installments > 48 ||
    (issuer_id && !/^\d{1,20}$/.test(issuer_id)) ||
    !/^\d{7,8}$/.test(payer?.identification?.number || '')
  )
    invalid('Revisá el medio de pago.');
  await verifySeller();
  const order = await register(request, false, true);
  if (!order.created) return reconcile(ref);
  let payment;
  try {
    payment = await api(
      '',
      'POST',
      {
        transaction_amount: order.total,
        token,
        payment_method_id,
        installments,
        ...(issuer_id && { issuer_id: String(issuer_id) }),
        payer: {
          email: request.data.email.trim(),
          identification: { type: 'DNI', number: String(payer.identification.number) },
        },
        description: 'Club del Anfitrión · Pedido ' + order.numero,
        external_reference: ref.id,
        ...(process.env.MP_NOTIFICATION_URL && { notification_url: process.env.MP_NOTIFICATION_URL }),
      },
      ref.id,
    );
  } catch (error) {
    if (error.definitive) return settle(ref, null);
    return response((await ref.get()).data());
  }
  return settle(ref, payment);
}
function signed(event) {
  const id = event.queryStringParameters?.['data.id'];
  const request = event.headers['x-request-id'];
  const secret = process.env.MP_WEBHOOK_SECRET;
  const parts = Object.fromEntries(
    (event.headers['x-signature'] || '').split(',').map((x) => x.trim().split('=')),
  );
  if (
    !secret ||
    !request ||
    !/^\d+$/.test(id || '') ||
    !/^\d+$/.test(parts.ts || '') ||
    !/^\w{64}$/.test(parts.v1 || '')
  )
    return false;
  const digest = createHmac('sha256', secret)
    .update('id:' + id + ';request-id:' + request + ';ts:' + parts.ts + ';')
    .digest('hex');
  return timingSafeEqual(Buffer.from(digest), Buffer.from(parts.v1));
}
async function webhook(event) {
  if (event.httpMethod !== 'POST' || !signed(event)) return { statusCode: 401, body: '' };
  const payment = await api('/' + event.queryStringParameters['data.id']);
  if (/^cda_[a-f0-9]{32}$/.test(payment.external_reference))
    await settle(orders.doc(payment.external_reference), payment);
  return { statusCode: 200, body: 'OK' };
}
module.exports = { processPayment, webhook, reconcile, settle, signed };
