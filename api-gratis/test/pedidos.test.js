const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID, createHmac } = require('node:crypto');
const local = /^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '');
test('Firestore local · pagos, reserva, correos, puntos y stock', { skip: !local }, async (t) => {
  const { initializeApp, deleteApp } = require('firebase-admin/app');
  const app = initializeApp({ projectId: 'demo-club' });
  const db = require('firebase-admin/firestore').getFirestore();
  const { processPayment, createPickupOrder, managePickupOrder, expire } = require('../pedidos');
  const { webhook, signed } = require('../mercadopago');
  const { jpg } = require('../correo');
  const uid = randomUUID(),
    id = randomUUID(),
    code = randomUUID().toUpperCase();
  const auth = { uid, token: { email_verified: true, cda_email_otp: true } };
  const profile = db.doc('usuarios/' + uid),
    product = db.doc('productos/' + id),
    coupon = db.doc('cupones/' + code);
  await Promise.all([
    profile.set({ puntos: 0, dni: '87654321' }),
    product.set({
      titulo: 'Tinto & blanco',
      precio: 12000,
      precioTransferencia: 11000,
      stock: 4,
      imagenUrl: 'https://res.cloudinary.com/club/image/upload/v123/wine.avif',
    }),
    coupon.set({ activo: true, valor: 10, tipo: 'porcentaje', usos: 0, maxUsos: 3, destinatarioUid: uid }),
  ]);
  const data = {
    clientRequestId: randomUUID(),
    nombre: 'María López',
    dni: '12345678',
    email: 'maria@example.test',
    telefono: '3537513148',
    tipo_entrega: 'retiro_local',
    items: [{ id, qty: 1, precio: 1 }],
    cuponCodigo: code,
    total_centavos: 1080000,
    token: 'fake_card_token',
    payer: { identification: { number: '12345678' } },
    payment_method_id: 'visa',
    installments: 1,
  };
  Object.assign(process.env, {
    MP_ACCESS_TOKEN: 'dummy',
    MP_WEBHOOK_SECRET: 'fake',
    MP_COLLECTOR_ID: '42',
    MP_LIVE_MODE: 'false',
    EMAILJS_PRIVATE_KEY: 'dummy',
    EMAILJS_ORDER_TEMPLATE_ID: 'test',
  });
  let status = 'approved',
    charges = 0,
    mail = [],
    payment;
  t.mock.method(global, 'fetch', async (url, opt) => {
    if (url === 'https://api.mercadopago.com/users/me') {
      assert.equal(opt.headers.Authorization, 'Bearer dummy');
      return { ok: true, json: async () => ({ id: 42, site_id: 'MLA' }) };
    }
    if (url.includes('emailjs.com')) {
      const params = JSON.parse(opt.body).template_params;
      mail.push(params);
      return { ok: true };
    }
    if (opt.method === 'POST') {
      const input = JSON.parse(opt.body);
      charges++;
      assert.equal(input.transaction_amount, 10800);
      assert.ok(opt.headers['X-Idempotency-Key']);
      payment = {
        id: charges,
        status,
        transaction_amount: 10800,
        currency_id: 'ARS',
        collector_id: 42,
        external_reference: input.external_reference,
        live_mode: false,
      };
    }
    if (opt.method === 'PUT') payment.status = 'cancelled';
    return { ok: true, json: async () => payment };
  });
  t.after(async () => {
    await db.terminate();
    await deleteApp(app);
  });
  const read = async (r) => (await r.get()).data();
  process.env.MP_LIVE_MODE = 'true';
  process.env.MP_NOTIFICATION_URL = 'https://example.test/webhook';
  process.env.MP_COLLECTOR_ID = '43';
  await assert.rejects(processPayment({ auth, data }), /cuenta del comercio/);
  assert.equal(charges, 0);
  assert.equal((await read(product)).stock, 4);
  process.env.MP_COLLECTOR_ID = '42';
  await assert.rejects(processPayment({ auth, data: { ...data, total_centavos: 1 } }), /importe/);
  process.env.MP_LIVE_MODE = 'false';
  await assert.rejects(processPayment({ auth, data: { ...data, total_centavos: 1 } }), /importe/);
  await assert.rejects(processPayment({ auth: { ...auth, uid: 'other' }, data }), /personal/);
  const [a, b] = await Promise.all([processPayment({ auth, data }), processPayment({ auth, data })]);
  assert.equal(a.codigo, b.codigo);
  assert.equal(charges, 1);
  const ref = db.doc('pedidos/' + payment.external_reference);
  assert.equal((await read(ref)).correo_compra_enviado, true);
  const event = {
    httpMethod: 'POST',
    headers: { 'x-request-id': 'abc' },
    queryStringParameters: { 'data.id': '1' },
  };
  assert.ok(!signed(event));
  const mac = createHmac('sha256', 'fake').update('id:1;request-id:abc;ts:123;').digest('hex');
  event.headers['x-signature'] = 'ts=123,v1=' + mac;
  payment.transaction_amount = 1;
  await assert.rejects(webhook(event), /coincide/);
  payment.transaction_amount = 10800;
  assert.equal((await webhook(event)).statusCode, 200);
  assert.equal(mail.length, 1);
  assert.match(mail[0].html, /wine\.jpg/);
  assert.doesNotMatch(mail[0].html, /avif/);
  assert.match(jpg('http://bad.test/photo.jpg'), /^https:.*jpg$/);
  assert.equal((await read(profile)).puntos, 100);
  const admin = (action, codigo) =>
    managePickupOrder({
      auth: { uid, token: { ...auth.token, admin: true } },
      data: { id: ref.id, action, codigo },
    });
  await assert.rejects(managePickupOrder({ auth, data: { id: ref.id, action: 'preparar' } }), /equipo/);
  await assert.rejects(admin('listo'), /preparación/);
  await admin('preparar');
  await admin('listo');
  await admin('reenviar');
  assert.equal(mail.length, 3);
  await assert.rejects(admin('entregar', 'incorrecto'), /código/);
  await admin('entregar', a.codigo);
  const order = await read(ref);
  assert.equal(order.estado_logistico, 'entregado');
  assert.equal(order.historial_estados.length, 6);
  assert.ok(order.aviso_retiro_enviado_at);
  status = 'rejected';
  const reject = await processPayment({ auth, data: { ...data, clientRequestId: randomUUID() } });
  assert.equal(reject.estado_pago, 'rechazado');
  status = 'in_process';
  const retry = { ...data, clientRequestId: randomUUID() };
  assert.equal((await processPayment({ auth, data: retry })).estado_pago, 'in_process');
  await assert.rejects(
    createPickupOrder({ auth, data: { ...data, clientRequestId: randomUUID(), total_centavos: 990000 } }),
    /pendiente/,
  );
  assert.equal(
    (await processPayment({ auth, data: { ...retry, action: 'cancel' } })).estado_pago,
    'rechazado',
  );
  assert.equal((await read(product)).stock, 3);
  assert.equal((await read(coupon)).usos, 1);
  const reservation = { ...data, clientRequestId: randomUUID(), total_centavos: 990000 };
  const r = await createPickupOrder({ auth, data: reservation });
  assert.ok(r.reserva_expira_at > Date.now());
  const reserved = (await db.collection('pedidos').where('codigoRetiro', '==', r.codigo).get()).docs[0].ref;
  await assert.rejects(
    createPickupOrder({
      auth,
      data: { ...reservation, clientRequestId: randomUUID(), items: [{ id, qty: 3 }] },
    }),
    /disponibilidad/,
  );
  await reserved.update({ reserva_expira_at: new Date(1) });
  await expire(reserved);
  await expire(reserved);
  assert.equal((await read(reserved)).estado, 'vencido');
  assert.equal((await read(product)).stock, 3);
  assert.equal((await read(coupon)).usos, 1);
  assert.equal(mail.length, 3);
  const plain = await createPickupOrder({
    auth,
    data: { ...reservation, clientRequestId: randomUUID(), cuponCodigo: '', total_centavos: 1100000 },
  });
  const plainRef = (await db.collection('pedidos').where('codigoRetiro', '==', plain.codigo).get()).docs[0]
    .ref;
  const store = (action) =>
    managePickupOrder({
      auth: { uid, token: { ...auth.token, admin: true } },
      data: { id: plainRef.id, action, codigo: plain.codigo, metodoPago: 'efectivo' },
    });
  await store('preparar');
  await store('listo');
  await assert.rejects(store('entregar'), /disponible/);
  await store('pagar');
  await store('pagar');
  await store('entregar');
  assert.equal((await read(profile)).puntos, 210);
  assert.equal(mail.length, 4);
});
