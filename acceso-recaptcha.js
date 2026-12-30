const SITE_KEY = '6LcLSVQuAAAAACvB2600XCd_ieHgrjCaMgtQllUH';
const endpoint = 'https://club-del-anfitrion-api-8a6f1.netlify.app/.netlify/functions/recaptcha';
const form = document.getElementById('account-form');
const feedback = document.getElementById('captcha-error');
const unavailable = 'No pudimos cargar reCAPTCHA. Revisá tu conexión o el bloqueador de anuncios y volvé a intentar.';
let loading;
let proof;

function timeout(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(reject, ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

function load() {
  if (loading) return loading;
  if (SITE_KEY.startsWith('PEGAR_')) return Promise.reject();
  const tag = document.createElement('script');
  tag.async = true;
  tag.dataset.accessCaptcha = '';
  tag.src = 'https://www.google.com/recaptcha/enterprise.js?render=' + encodeURIComponent(SITE_KEY);
  loading = timeout(new Promise((resolve, reject) => {
    tag.onerror = reject;
    tag.onload = () => {
      const api = window.grecaptcha?.enterprise;
      if (!api?.ready) return reject();
      api.ready(() => resolve(api));
    };
    document.head.append(tag);
  }), 10000).catch(error => {
    tag.remove();
    loading = undefined;
    throw error;
  });
  return loading;
}

function active() {
  return !form.hidden && !document.getElementById('captcha-notice').hidden;
}
function prepare(event) {
  if (!event.isTrusted || !active() || feedback.textContent || event.target.closest('#reset')) return;
  load().catch(() => {
    if (active()) feedback.textContent = unavailable;
  });
}
// El formulario enfoca el correo automáticamente al entrar. Ese foco no carga Google.
for (const type of ['pointerdown', 'keydown', 'input']) form.addEventListener(type, prepare);
document.getElementById('modes').addEventListener('click', prepare);
export function setView(view) {
  feedback.textContent = '';
  document.getElementById('captcha-notice').hidden = !['login', 'registro'].includes(view);
}

export async function verify(action, email) {
  feedback.textContent = '';
  let message = unavailable;
  try {
    const api = await load();
    const token = await timeout(api.execute(SITE_KEY, { action }), 12000);
    message = 'No se completó la verificación. Volvé a intentar.';
    if (!token) throw Error();
    message = 'No pudimos conectar con la verificación. Revisá tu conexión y volvé a intentar.';
    const response = await fetch(endpoint + '?op=' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, email }), signal: AbortSignal.timeout(12000)
    });
    if (response.status === 403) message = 'No pudimos validar que seas una persona. Volvé a intentar.';
    if (!response.ok) throw Error();
    const result = await response.json();
    if (result.ok !== true || result.proof?.action !== action || !result.proof.signature) throw Error();
    proof = result.proof;
    try { sessionStorage.setItem('cda-access-proof', JSON.stringify(proof)); } catch {}
    return true;
  } catch {
    feedback.textContent = message;
    return false;
  }
}
export function accessProof() {
  try { return proof || JSON.parse(sessionStorage.getItem('cda-access-proof')); } catch { return proof; }
}
