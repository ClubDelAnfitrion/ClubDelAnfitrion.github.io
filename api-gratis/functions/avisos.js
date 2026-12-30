const { cert, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldPath, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

const origin = 'https://clubdelanfitrion.com.ar';
const headers = {
  'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, x-firebase-appcheck, firebase-instance-id-token',
  'Content-Type': 'application/json', 'Cache-Control': 'no-store'
};
const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });
const deny = (code, status) => reply(code, { error: { status, message: 'No se pudo procesar el aviso.' } });

function target(link) {
  const url = new URL(link || '/', origin);
  if (url.protocol !== 'https:' || url.username || url.password) throw Error();
  return url.href;
}

async function sendBatch(db, id) {
  const queue = db.collection('cola_notificaciones').doc(id);
  const devices = db.collection('tokens_notificaciones');
  // Reservar el lote antes de contactar a FCM. Si la respuesta se pierde,
  // no volver a enviar automáticamente un lote de resultado incierto.
  const job = await db.runTransaction(async tx => {
    const item = (await tx.get(queue)).data();
    if (!item || !(item.creadoEn?.toMillis() > Date.now() - 3600000)) return { estado: 'vencido' };
    const { estado, aceptadas = 0, fallidas = 0, eliminadas = 0, codigo } = item;
    if (!['pendiente', 'continuar'].includes(estado))
      return { estado, aceptadas, fallidas, eliminadas, codigo };
    const link = target(item.link);
    tx.update(queue, { estado: 'enviando', actualizadoEn: FieldValue.serverTimestamp() });
    return { data: { title: item.titulo, body: item.mensaje, link, aviso: id },
      cursor: item.cursor, aceptadas, fallidas, eliminadas };
  });
  if (!job.data) return job;
  try {
    let query = devices.orderBy(FieldPath.documentId()).limit(51);
    if (job.cursor) query = query.startAfter(job.cursor);
    const snap = await query.get();
    const docs = snap.docs.slice(0, 50);
    const result = { estado: snap.size > 50 ? 'continuar' : 'enviado',
      aceptadas: job.aceptadas, fallidas: job.fallidas, eliminadas: job.eliminadas };
    const batch = db.batch();
    if (docs.length) {
      const sent = await getMessaging().sendEachForMulticast({
        tokens: docs.map(doc => doc.id), data: job.data,
        webpush: { headers: { TTL: '3600', Urgency: 'normal' } }
      });
      result.aceptadas += sent.successCount;
      result.fallidas += sent.failureCount;
      sent.responses.forEach((item, i) => {
        if (item.success) return;
        result.codigo = item.error?.code || 'sin-confirmar';
        if (['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(item.error?.code)) {
          batch.delete(docs[i].ref);
          result.eliminadas++;
        }
      });
    }
    batch.update(queue, { ...result, actualizadoEn: FieldValue.serverTimestamp(),
      cursor: result.estado === 'continuar' ? docs.at(-1).id : FieldValue.delete() });
    await batch.commit();
    return result;
  } catch {
    const failure = { estado: 'error', codigo: 'envio-sin-confirmar' };
    await queue.update(failure);
    return failure;
  }
}

exports.handler = async event => {
  if (event.headers?.origin !== origin) return deny(403, 'PERMISSION_DENIED');
  if (event.httpMethod === 'OPTIONS') return reply(204, '');
  if (event.httpMethod !== 'POST' || !event.body || event.body.length > 4096) return deny(400, 'INVALID_ARGUMENT');
  let data;
  try { data = JSON.parse(event.body).data; } catch { return deny(400, 'INVALID_ARGUMENT'); }
  try {
    if (!getApps().length) {
      const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      if (account.project_id !== 'clubdelanfitrion-8a6f1') throw Error();
      initializeApp({ credential: cert(account) });
    }
    const token = /^Bearer (\S+)$/i.exec(event.headers?.authorization || '')?.[1];
    const user = token && await getAuth().verifyIdToken(token, true).catch(() => null);
    if (!user) return deny(401, 'UNAUTHENTICATED');
    if (!user.email_verified || !(user.admin === true || user.email === 'clubdelanfitrion@gmail.com') ||
        !(user.firebase?.sign_in_provider === 'google.com' || user.cda_email_otp === true))
      return deny(403, 'PERMISSION_DENIED');
    const db = getFirestore();
    if (data?.accion === 'contar') {
      const snap = await db.collection('tokens_notificaciones').count().get();
      return reply(200, { data: { total: snap.data().count } });
    }
    if (data?.accion !== 'enviar' || typeof data.id !== 'string' || !/^[A-Za-z0-9]{20}$/.test(data.id))
      return deny(400, 'INVALID_ARGUMENT');
    return reply(200, { data: await sendBatch(db, data.id) });
  } catch { return deny(503, 'UNAVAILABLE'); }
};
