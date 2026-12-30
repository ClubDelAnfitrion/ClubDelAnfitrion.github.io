const { approved, permittedOrigin } = require('../acceso');
const { cert, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const projectId = 'clubdelanfitrion-8a6f1';
const origin = 'https://clubdelanfitrion.com.ar';
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, x-firebase-appcheck, firebase-instance-id-token',
};
const httpStatuses = {
  'invalid-argument': 400,
  'unauthenticated': 401,
  'not-found': 404,
  'permission-denied': 403,
  'already-exists': 409,
  'failed-precondition': 400,
  'resource-exhausted': 429,
  'unavailable': 503,
};
const accountOperations = new Set(['cdaVerificationEmailJs', 'cdaSaveMemberProfile']);
const orderOperations = new Set(['createPickupOrder','cdaRegisterStoreSale','managePickupOrder','cdaOrderHistory','requestPickupCancellation']);

const clubOperations = new Set(['cdaRedeemReward', 'cdaUseVoucher', 'cdaCreateReservation']);

function reply(statusCode, data) {
  return { statusCode, headers, body: data === undefined ? '' : JSON.stringify(data) };
}

function failure(code, message, details) {
  return reply(httpStatuses[code] || 500, {
    error: { status: code.toUpperCase().replaceAll('-', '_'), message, details },
  });
}

exports.handler = async (event) => {
  const requestOrigin = event.headers?.origin;
  const localAccount = accountOperations.has(event.queryStringParameters?.op) && permittedOrigin(requestOrigin);
  const result = await handle(event, localAccount);
  if (localAccount) result.headers = { ...headers, 'Access-Control-Allow-Origin': requestOrigin, Vary: 'Origin' };
  return result;
};

async function handle(event, localAccount) {
  if (event.headers?.origin !== origin && !localAccount) {
    return reply(403, { error: { status: 'PERMISSION_DENIED', message: 'Origen no permitido.' } });
  }
  if (event.httpMethod === 'OPTIONS') return reply(204);
  if (event.httpMethod !== 'POST') return reply(405, { error: { status: 'INVALID_ARGUMENT', message: 'Usá POST.' } });

  const operation = event.queryStringParameters?.op;
  if (!accountOperations.has(operation) && !orderOperations.has(operation) && !clubOperations.has(operation)) return failure('not-found', 'Operación no disponible.');
  const token = /^Bearer (\S+)$/i.exec(event.headers?.authorization || '')?.[1];
  if (!token && operation !== 'cdaCreateReservation') return failure('unauthenticated', 'Iniciá sesión para continuar.');

  let payload;
  try {
    const body = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body;
    if (!body || body.length > 16384) return failure('invalid-argument', 'Solicitud inválida.');
    payload = JSON.parse(body);
    if (!payload || !Object.hasOwn(payload, 'data')) return failure('invalid-argument', 'Solicitud inválida.');
  } catch {
    return failure('invalid-argument', 'Solicitud inválida.');
  }

  try {
    if (!getApps().length) {
      const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '{}');
      if (account.project_id !== projectId) throw new Error('invalid-project-credentials');
      initializeApp({ projectId, credential: cert(account) });
    }
    const identity = token ? await getAuth().verifyIdToken(token, true) : null;
    const needsProof = (operation === 'cdaVerificationEmailJs' && payload.data?.action === 'send') ||
      (operation === 'cdaSaveMemberProfile' && identity.firebase?.sign_in_provider === 'password' && !identity.cda_email_otp);
    if (needsProof && !approved(payload.data?.proof, identity, event.headers.origin, 'register')) {
      return failure('permission-denied', 'Verificación vencida. Cerrá sesión y volvé a ingresar.');
    }
    if (operation === 'cdaVerificationEmailJs' && payload.data?.action === 'send' &&
        !process.env.CDA_EMAILJS_PRIVATE_KEY) {
      throw new Error('missing-emailjs-secret');
    }
    const operations = clubOperations.has(operation) ? require('../club.js') : orderOperations.has(operation) ? require('../pedidos.js') : require('../operaciones.js');
    const result = await operations[operation]({
      auth: identity && { uid: identity.uid, token: identity },
      data: payload.data,
    });
    return reply(200, { data: result });
  } catch (error) {
    if (Object.hasOwn(httpStatuses, error.code)) return failure(error.code, error.message, error.details);
    if (['auth/id-token-expired', 'auth/id-token-revoked', 'auth/invalid-id-token',
         'auth/argument-error', 'auth/user-disabled', 'auth/user-not-found'].includes(error.code)) {
      return failure('unauthenticated', 'Volvé a iniciar sesión.');
    }
    console.error('Error interno de cuentas', error.code || error.name);
    return failure('internal', 'El servicio de cuentas no pudo completar la operación.');
  }
};
