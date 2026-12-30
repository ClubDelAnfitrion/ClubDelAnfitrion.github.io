const { permittedOrigin, issue } = require('../acceso');

exports.handler = async (event) => {
  const origin = event.headers?.origin;
  const headers = {
    'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin',
    'Access-Control-Max-Age': '600', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS'
  };
  const reply = (statusCode, data = { ok: false }) =>
    ({ statusCode, headers, body: statusCode === 204 ? '' : JSON.stringify(data) });
  if (!permittedOrigin(origin)) return reply(403);
  headers['Access-Control-Allow-Origin'] = origin;
  if (event.httpMethod === 'OPTIONS') return reply(204);
  if (event.httpMethod !== 'POST') return reply(405);

  const action = event.queryStringParameters?.op;
  if (!['login', 'register'].includes(action) || !event.body || event.body.length > 16384) return reply(400);
  let input;
  try { input = JSON.parse(event.body); } catch { return reply(400); }
  const { token, email } = input || {};
  if (typeof token !== 'string' || !token.trim() || typeof email !== 'string' ||
      !email.includes('@') || email.length > 254) return reply(400);

  const env = process.env;
  const project = env.RECAPTCHA_PROJECT_ID;
  const siteKey = env.RECAPTCHA_SITE_KEY;
  const key = env.RECAPTCHA_API_KEY;
  const threshold = Number(action === 'login' ? env.RECAPTCHA_LOGIN_THRESHOLD : env.RECAPTCHA_REGISTER_THRESHOLD);
  if (!project || !key || !siteKey || !env.CODIGO_SECRET ||
      !(threshold > 0 && threshold <= 1)) return reply(503);
  try {
    const url = 'https://recaptchaenterprise.googleapis.com/v1/projects/' +
      encodeURIComponent(project) + '/assessments';
    const result = await fetch(url, {
      method: 'POST', signal: AbortSignal.timeout(7500),
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
      body: JSON.stringify({ event: { token, siteKey, expectedAction: action } })
    });
    if (!result.ok) return reply(503);
    const { tokenProperties: props, riskAnalysis } = await result.json();
    const score = riskAnalysis?.score;
    if (props?.valid !== true || props.action !== action ||
        props.hostname !== new URL(origin).hostname ||
        !Number.isFinite(score) || score < threshold || score > 1) return reply(403);
    return reply(200, { ok: true, proof: issue(action, email, origin) });
  } catch {
    return reply(503);
  }
};
