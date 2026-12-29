const { createHmac, timingSafeEqual } = require('node:crypto');

// Sólo el entorno de pruebas debe incluir un origen localhost explícito.
function permittedOrigin(origin) {
  if (origin === 'https://clubdelanfitrion.com.ar') return true;
  return /^https?:\/\/localhost(:\d+)?$/.test(origin) &&
    origin === process.env.RECAPTCHA_LOCAL_ORIGIN;
}

// El token de Google se consume una sola vez. La constancia corta permite
// reintentar el código en la misma pestaña sin ejecutar Google en otras vistas.
function sign(action, email, issued, origin) {
  return createHmac('sha256', process.env.CODIGO_SECRET)
    .update(JSON.stringify(['acceso-v1', action, email.trim().toLowerCase(), issued, origin]))
    .digest('base64url');
}

function issue(action, email, origin) {
  const issued = Date.now();
  return { action, issued, signature: sign(action, email, issued, origin) };
}

function approved(proof, identity, origin, expected) {
  if (!proof || !identity?.email || !process.env.CODIGO_SECRET || !permittedOrigin(origin)) return false;
  const { issued, action, signature } = proof;
  const auth = identity.auth_time * 1000;
  if (!['login', 'register'].includes(action) || (expected && action !== expected) ||
      !Number.isSafeInteger(issued) || !Number.isFinite(auth) ||
      issued > Date.now() || Date.now() - issued > 20 * 60000 ||
      auth < issued - 5000 || auth > issued + 120000 ||
      typeof signature !== 'string' || !/^[\w-]{43}$/.test(signature)) return false;
  return timingSafeEqual(Buffer.from(signature), Buffer.from(sign(action, identity.email, issued, origin)));
}

module.exports = { permittedOrigin, issue, approved };
