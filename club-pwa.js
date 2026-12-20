export async function startClub(sdk) {
  if (!('serviceWorker' in navigator)) return;
  const state = window.clubPwa;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const display = matchMedia('(display-mode: standalone)');
  const standalone = () => display.matches || navigator.standalone === true;
  function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key,value) { try { localStorage.setItem(key,value); } catch {} }
  if (standalone()) save('clubInstalled','1');
  const host = document.createElement('aside');
  host.style.cssText = 'position:fixed;bottom:calc(14px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(410px,94vw);z-index:2147483000';
  host.hidden = true;
  document.body.append(host);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<style>
    section{background:linear-gradient(130deg,#391719,#180d0e);border:1px solid #b99561;border-radius:22px;box-shadow:0 14px 45px #12060666;padding:20px;color:#fff7eb;font:15px/1.5 system-ui;max-height:70vh;overflow:auto}
    header{display:flex;align-items:center;gap:14px}
    img{border-radius:50%;border:1px solid #c9a670}
    small{color:#eac68a;letter-spacing:2px;font:600 10px system-ui}
    h2{margin:4px 0 0;font:normal 24px Georgia}
    p,ol{margin:14px 0;color:#ebdbd1}ol{padding-left:20px}li{margin:8px 0}
    svg{vertical-align:middle;color:#edc688}
    footer{display:flex;gap:8px;flex-wrap:wrap}
    button{flex:1 1 auto;font:600 14px system-ui;padding:12px 8px;border-radius:32px;background:transparent;color:#fff4e2;border:1px solid #b8946b;cursor:pointer}
    #yes{background:#e9c486;color:#2b1011}button:hover{filter:brightness(1.12)}[hidden]{display:none}
  </style><section role="dialog" aria-labelledby="title">
  <header><img width="54" height="54" src="./icon-192.png" alt=""><div><small>CLUB DEL ANFITRIÓN</small><h2 id="title"></h2></div></header>
  <p id="copy" aria-live="polite"></p>
  <ol hidden><li>Tocá <b>Compartir</b> <svg width="22" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 15V2m-5 5 5-5 5 5M7 10H3v12h18V10h-4"/></svg> en la barra inferior de Safari. Si no aparece, abrí el menú <b>•••</b>.</li>
  <li>Elegí <b>⊞ Agregar a pantalla de inicio</b> y confirmá con <b>Agregar</b>.</li></ol>
  <footer><button id="no">No por ahora</button><button id="yes">Sí, instalar app</button></footer></section>`;
  const el = selector => root.querySelector(selector);
  const news = document.getElementById('club-news');
  const status = document.getElementById('club-news-status');
  let registration, messaging, ready = false, dismissed = false, mode = '', busy = false;
  function close() {
    dismissed = true;
    host.hidden = true;
    save(mode === 'news' ? 'clubNewsLater' : 'clubInstallLater',Date.now()+7*86400000);
  }
  function refresh() {
    if (!ready || dismissed || busy) return;
    if (document.documentElement.classList.contains('age-locked') || document.querySelector('#cda-loader:not(.cda-leaving)')) return;
    const installed = standalone() || state.installed;
    const offerNews = installed && messaging && Notification.permission === 'default' && !(+read('clubNewsLater') > Date.now());
    const offerInstall = !installed && !read('clubInstalled') && !(+read('clubInstallLater') > Date.now()) && (ios || state.prompt);
    host.hidden = !(offerInstall || offerNews);
    if (host.hidden) return;
    mode = offerNews ? 'news' : 'install';
    el('ol').hidden = true;
    el('#title').textContent = offerNews ? '¿Te avisamos?' : 'El Club en tu pantalla';
    el('#copy').textContent = offerNews ? 'Recibí avisos de nuevos ingresos, promociones y eventos.' : 'Instalá la app para entrar al catálogo y ver las promociones con un toque.';
    el('#yes').textContent = offerNews ? 'Recibir novedades' : 'Sí, instalar app';
  }
  state.refresh = refresh;
  display.addEventListener?.('change',refresh);
  el('#no').onclick = close;
  host.addEventListener('keydown',e => { if(e.key === 'Escape') close(); });
  el('#yes').onclick = async () => {
    if (mode === 'news') return subscribe();
    if (mode === 'steps') return close();
    if (ios) {
      mode = 'steps';
      el('#title').textContent = 'Instalá desde Safari';
      el('#copy').textContent = 'Seguí estos dos pasos en tu iPhone o iPad.';
      el('ol').hidden = false;
      el('#yes').textContent = 'Entendido';
      return;
    }
    const prompt = state.prompt;
    if (!prompt) return;
    state.prompt = null;
    host.hidden = true;
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome !== 'accepted') close();
    } catch { close(); }
  };
  async function subscribe(silent = false) {
    if (busy) return;
    busy = true;
    news.disabled = el('#yes').disabled = true;
    const report = text => {
      status.textContent = text;
      if (mode === 'news') el('#copy').textContent = text;
    };
    try {
      if (sdk.vapidKey.startsWith('PEGAR_')) return report('Los avisos todavía no están disponibles.');
      const permission = Notification.permission === 'default' && !silent ?
        await Notification.requestPermission() : Notification.permission;
      if (permission !== 'granted') {
        report('Para recibir avisos, habilitá las notificaciones en los ajustes del navegador.');
        return;
      }
      const token = await sdk.getToken(messaging,{vapidKey:sdk.vapidKey, serviceWorkerRegistration:registration});
      if (!token) throw new Error('Sin registro');
      let device = read('clubDevice');
      if (!device) {
        device = crypto.randomUUID();
        localStorage.setItem('clubDevice',device);
      }
      await sdk.setDoc(sdk.doc(sdk.getFirestore(sdk.app),'tokens_notificaciones',token),{
        token, fechaActualizacion:sdk.serverTimestamp(), dispositivo:device,
        plataforma:ios ? 'iOS' : /Android/.test(navigator.userAgent) ? 'Android' : 'Web'
      });
      news.hidden = true;
      if (mode === 'news') host.hidden = true;
      report('✓ Novedades activadas');
    } catch {
      report('No se pudieron activar los avisos. Volvé a intentarlo.');
    } finally {
      busy = false;
      news.disabled = el('#yes').disabled = false;
    }
  }
  const observer = new MutationObserver(() => {
    if (!document.documentElement.classList.contains('age-locked') && !document.querySelector('#cda-loader:not(.cda-leaving)')) {
      observer.disconnect();
      setTimeout(() => { ready = true; refresh(); },3500);
    }
  });
  observer.observe(document.documentElement,{attributes:true,childList:true,subtree:true});
  host.dataset.active = '1';
  try {
    await navigator.serviceWorker.register('./firebase-messaging-sw.js');
    registration = await navigator.serviceWorker.ready;
    if (!await sdk.isSupported()) return;
    messaging = sdk.getMessaging(sdk.app);
    news.hidden = false;
    news.onclick = () => subscribe();
    if (Notification.permission === 'granted') await subscribe(true);
    refresh();
  } catch { status.textContent = 'No se pudo iniciar el servicio de avisos.'; }
}
