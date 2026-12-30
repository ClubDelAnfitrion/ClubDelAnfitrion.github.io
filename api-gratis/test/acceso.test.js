const test = require('node:test');
const assert = require('node:assert/strict');
const { handler } = require('../functions/recaptcha');
const { approved } = require('../acceso');
const origin = 'https://clubdelanfitrion.com.ar';
const email = 'persona@example.test';
const local = 'http://localhost:4173';

test.beforeEach(() => {
  Object.assign(process.env, {
    CODIGO_SECRET: require('node:crypto').randomUUID(),
    RECAPTCHA_PROJECT_ID: 'test', RECAPTCHA_SITE_KEY: 'public-test',
    RECAPTCHA_API_KEY: 'test-only', RECAPTCHA_LOGIN_THRESHOLD: '0.5',
    RECAPTCHA_REGISTER_THRESHOLD: '0.7'
  });
  delete process.env.RECAPTCHA_LOCAL_ORIGIN;
});

function request(op = 'login', source = origin, token = 'mock') {
  return handler({ httpMethod: 'POST', headers: { origin: source },
    queryStringParameters: { op }, body: JSON.stringify({ token, email }) });
}
function google(t, action, score, valid = true, hostname = new URL(origin).hostname) {
  return t.mock.method(global, 'fetch', async () => ({
    ok: true, json: async () => ({ tokenProperties: { valid, action, hostname }, riskAnalysis: { score } })
  }));
}
test('rechaza origen, acción o token incorrectos sin consultar a Google', async t => {
  const api = google(t, 'login', 1);
  assert.equal((await request('login', local)).statusCode, 403);
  assert.equal((await request('login', 'https://example.test')).statusCode, 403);
  assert.equal((await request('otro')).statusCode, 400);
  assert.equal((await request('login', origin, '')).statusCode, 400);
  assert.equal(api.mock.calls.length, 0);
});
for (const op of ['login','register']) {
  test(op + ' valida el umbral y firma la constancia para el correo y el origen', async t => {
    const api = google(t, op, op === 'login' ? 0.5 : 0.7);
    const res = await request(op);
    assert.equal(res.statusCode, 200);
    const [url, options] = api.mock.calls[0].arguments;
    assert.equal(url, 'https://recaptchaenterprise.googleapis.com/v1/projects/test/assessments');
    assert.equal(JSON.parse(options.body).event.expectedAction, op);
    const { proof } = JSON.parse(res.body);
    const who = { email, auth_time: Math.floor(Date.now() / 1000) };
    assert(approved(proof, who, origin, op));
    assert(!approved(proof, who, origin, op === 'login' ? 'register' : 'login'));
    assert(!approved(proof, { ...who, email: 'otra@example.test' }, origin));
    assert(!approved(proof, { ...who, auth_time: 1 }, origin));
    assert(!approved({ ...proof, signature: 'a'.repeat(43) }, who, origin));
    assert(!approved(null, who, origin));
    assert(!res.body.includes('test-only'));
    t.mock.method(Date, 'now', () => proof.issued + 21 * 60000);
    assert(!approved(proof, who, origin));
  });
}
for (const [op, ...args] of [
  ['register','register',0.6], ['login','login',0.4], ['register','login',1],
  ['login','register',1], ['login','login',1,false], ['login','login',1,true,'example.test'],
  ['login','login',undefined], ['login','login','1'], ['login','login',1.5]
]) test('deniega ' + op + ' con respuesta ' + JSON.stringify(args), async t => {
  google(t, ...args);
  assert.equal((await request(op)).statusCode, 403);
});
test('localhost requiere origen explícito y hostname coincidente', async t => {
  process.env.RECAPTCHA_LOCAL_ORIGIN = local;
  google(t, 'login', 1, true, 'localhost');
  assert.equal((await request('login', local)).statusCode, 200);
  assert.equal((await request('login', local+'0')).statusCode, 403);
  assert.equal((await request()).statusCode, 403);
});
test('red y configuración fallan de forma cerrada', async t => {
  const api = t.mock.method(global, 'fetch', async () => { throw Error('offline'); });
  assert.equal((await request()).statusCode, 503);
  delete process.env.RECAPTCHA_API_KEY;
  assert.equal((await request()).statusCode, 503);
  assert.equal(api.mock.calls.length, 1);
});
