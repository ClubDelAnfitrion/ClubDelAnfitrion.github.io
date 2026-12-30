const SITE_KEY = '6LcaSVQuAAAAAD8aXswTI3Jmk-I3Ab2OEsJJ6vto';
const endpoint = 'https://club-del-anfitrion-api-8a6f1.netlify.app/.netlify/functions/recaptcha';
const form = document.getElementById('account-form');
const feedback = document.getElementById('captcha-error');
const unavailable = 'No se cargó la casilla de Google. Tocá para reintentar. Si sigue fallando, revisá tu conexión o el bloqueador de anuncios.';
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
  tag.src = 'https://www.google.com/recaptcha/enterprise.js?render=explicit&hl=es';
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
const start = document.getElementById('captcha-start');
const container = document.getElementById('captcha-widget');
const widgets = new Map();
let current, mode, generation = 0;
function size() {
  return innerWidth < 380 || container.clientWidth < 304 ? 'compact' : 'normal';
}
function clearWidget() {
  generation++;
  if (current) {
    current.host.hidden = true;
    current.api.reset(current.id);
    current = null;
  }
  start.hidden = false;
  start.textContent = 'Mostrar verificación de Google';
}
async function render() {
  if (!active() || !mode) return;
  const version = generation;
  start.textContent = 'Cargando verificación…';
  try {
    const api = await load();
    if (version !== generation || !active()) return;
    if (current) return current;
    const key = mode + size();
    let widget = widgets.get(key);
    if (!widget) {
      const host = document.createElement('div');
      host.dataset.action = mode;
      container.append(host);
      const say = text => {
        if (current?.host === host) feedback.textContent = text;
      };
      let id;
      try { id = api.render(host, {
        sitekey: SITE_KEY, theme: 'dark', size: size(), action: mode,
        callback: () => say(''),
        'expired-callback': () => say('La verificación venció. Volvé a marcar la casilla.'),
        'error-callback': () => {
          if (current?.host !== host) return;
          clearWidget();
          feedback.textContent = unavailable;
        }
      }); } catch (error) { host.remove(); throw error; }
      widget = { api, host, id };
      widgets.set(key, widget);
    }
    current = widget;
    widget.host.hidden = false;
    start.hidden = true;
    feedback.textContent = '';
    return widget;
  } catch {
    if (version !== generation) return;
    start.textContent = 'Reintentar verificación';
    feedback.textContent = unavailable;
  }
}
function prepare(event) {
  if (!event.isTrusted || !active() || current || event.target.closest('#reset,#captcha-start') || feedback.textContent) return;
  render();
}
for (const type of ['pointerdown', 'keydown', 'input']) form.addEventListener(type, prepare);
start.addEventListener('click', () => render());
document.getElementById('modes').addEventListener('click', () => {
  requestAnimationFrame(() => render());
});
export function setView(view) {
  clearWidget();
  feedback.textContent = '';
  mode = view === 'registro' ? 'register' : view === 'login' ? 'login' : null;
  document.getElementById('captcha-notice').hidden = !mode;
  if (mode && loading) requestAnimationFrame(() => render());
}
window.addEventListener('resize', () => {
  if (current && active() && current !== widgets.get(mode + size())) {
    clearWidget();
    render();
  }
});
export async function verify(action, email) {
  feedback.textContent = '';
  const widget = current || await render();
  if (!widget || mode !== action) return false;
  const version = generation;
  let message = 'Marcá la casilla «No soy un robot» antes de continuar.';
  let token;
  try {
    token = widget.api.getResponse(widget.id);
    if (!token) throw Error();
    message = 'No pudimos conectar con el servicio de verificación del Club. Intentá de nuevo más tarde.';
    const response = await fetch(endpoint + '?op=' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, email }), signal: AbortSignal.timeout(12000)
    });
    if (response.status === 403) message = 'No pudimos validar que seas una persona. Volvé a intentar.';
    if (!response.ok) throw Error();
    const result = await response.json();
    if (version !== generation) return false;
    if (result.ok !== true || result.proof?.action !== action || !result.proof.signature) throw Error();
    proof = result.proof;
    try { sessionStorage.setItem('cda-access-proof', JSON.stringify(proof)); } catch {}
    return true;
  } catch {
    if (version === generation) feedback.textContent = message;
    return false;
  } finally {
    if (token && current === widget) widget.api.reset(widget.id);
  }
}
export function accessProof() {
  try { return proof || JSON.parse(sessionStorage.getItem('cda-access-proof')); } catch { return proof; }
}
