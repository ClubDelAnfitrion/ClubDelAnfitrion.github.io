/* Clubcito: controlador autónomo. No usa Firebase, almacenamiento ni HTML del modelo. */
(function clubcitoBoot() {
  'use strict';
  function initClubcito() {
    const mount = document.getElementById('clubcito-mount');
    if (!mount) return;
    const club = mount.dataset.section === 'club';
    mount.outerHTML = `<div id="clubcito-root">
  <section id="clubcito-panel" role="dialog" aria-labelledby="clubcito-title" aria-hidden="true" inert>
    <div id="clubcito-header">
      <div class="avatar" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M16 3v4M13 3h6M6 12a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v11a4 4 0 0 1-4 4H12l-6 3V12Z"/><circle cx="12" cy="15" r="1.5" fill="currentColor"/><circle cx="21" cy="15" r="1.5" fill="currentColor"/><path d="M12 21q4 4 9 0M3 14v7M29 14v7"/></svg></div>
      <div class="cda-heading">
        <h2 id="clubcito-title">Clubcito</h2>
        <p>Productos, precios, stock y cupones</p>
        <span id="clubcito-status" role="status">Listo para consultar</span>
      </div>
      <button type="button" id="clubcito-close" aria-label="Cerrar chat">✕</button>
    </div>
    <div id="clubcito-msgs" role="log" aria-label="Conversación con Clubcito" aria-live="polite" aria-relevant="additions text" tabindex="0"></div>
    <div id="clubcito-suggest" aria-label="Consultas sugeridas"></div>
    <p id="clubcito-feedback" role="alert"></p>
    <form id="clubcito-form" autocomplete="off" novalidate>
      <input id="clubcito-input" type="text" maxlength="800" placeholder="Escribí tu consulta…" aria-label="Mensaje para Clubcito" aria-describedby="clubcito-privacy clubcito-feedback" enterkeyhint="send">
      <button type="submit" id="clubcito-send">Enviar</button>
    </form>
    <div id="clubcito-tools">
      <button id="clubcito-track" type="button" data-act="open-track">Mis pedidos</button>
      <button id="clubcito-cancel" type="button" hidden>Cancelar consulta</button>
      <button id="clubcito-new" type="button" hidden>Ver respuesta nueva ↓</button>
    </div>
    <p id="clubcito-privacy">No compartas datos personales. La consulta y el contexto reciente se envían al servicio de Clubcito. Historial visible solo en esta pestaña.</p>
  </section>
  <button type="button" id="clubcito-fab" aria-expanded="false" aria-controls="clubcito-panel" aria-label="Abrir chat con Clubcito">
    <svg width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M16 3v4M13 3h6M6 12a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v11a4 4 0 0 1-4 4H12l-6 3V12Z"/><circle cx="12" cy="15" r="1.5" fill="currentColor"/><circle cx="21" cy="15" r="1.5" fill="currentColor"/><path d="M12 21q4 4 9 0M3 14v7M29 14v7"/></svg>
    <span class="cda-fab-label">¿Necesitás ayuda? Escribile a Clubcito</span>
  </button>
</div>`;
    if (club) {
      document.getElementById('clubcito-root').dataset.section = 'club';
      document.querySelector('#clubcito-header .cda-heading p').textContent = 'Beneficios, canjes y compras';
      document.getElementById('clubcito-track').textContent = 'Mis pedidos';
    }
    const ids = ['root', 'panel', 'fab', 'msgs', 'form', 'input', 'send', 'suggest', 'close', 'status', 'feedback', 'cancel', 'new', 'track'];
    const el = Object.fromEntries(ids.map(id => [id, document.getElementById('clubcito-' + id)]));
    if (ids.some(id => !el[id]) || el.root.dataset.initialized === '1') return;
    el.root.dataset.initialized = '1';
    const ENDPOINT = 'https://clubcito-chat.bauuorodaa.workers.dev/';
    const TIMEOUT_MS = 32000, MAX_MESSAGE = 800, MAX_REPLY = 1800;
    const history = [];
    let open = false, busy = false, active = null, sequence = 0, stick = true, lastConnection = 'ready', greeted = false;
    const suggestions = club ? ['¿Cómo sumo puntos?', '¿Cómo canjeo un premio?', '¿Cómo veo mis pedidos?', 'Comparar productos'] : ['Quiero comprar vino tinto', 'Comparar productos', 'Compartir mi carrito', '¿Hay cupones disponibles?'];
    const modalIds = ['age-gate', 'cart-modal', 'checkout-modal', 'track-modal', 'detail-modal', 'image-lightbox', 'auth-modal', 'register-success-modal', 'drawer', 'cancel-modal', 'voucher-modal', 'code-dialog'];
    const node = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
    function blocked() {
      if (document.documentElement.classList.contains('age-locked')) return true;
      return modalIds.slice(1).some(id => {
        const m = document.getElementById(id);
        return m && (m.tagName === 'DIALOG' ? m.open : id === 'drawer' ? m.getAttribute('aria-hidden') === 'false' : !m.classList.contains('hidden') && !m.hidden);
      });
    }
    function connection(state) {
      lastConnection = state;
      const current = navigator.onLine === false ? 'offline' : state;
      el.root.dataset.connection = current;
      el.status.textContent = ({ ready: 'Listo para consultar', success: 'Última consulta respondida', busy: 'Procesando tu consulta', error: 'No se pudo completar', offline: 'Sin conexión de red' })[current];
    }
    function syncViewport() {
      const vv = window.visualViewport;
      if (vv) { el.root.style.setProperty('--clubcito-vv-height', vv.height + 'px'); el.root.style.setProperty('--clubcito-vv-top', vv.offsetTop + 'px'); }
    }
    function scrollLatest(force = false) {
      if (force || stick) { el.msgs.scrollTop = el.msgs.scrollHeight; el.new.hidden = true; }
      else el.new.hidden = false;
    }
    function setOpen(value, restore = true) {
      if (value && blocked()) return;
      open = !!value;
      el.root.classList.toggle('is-open', open);
      // Compatibilidad del identificador/clase original; CSS deriva de un único estado raíz.
      el.panel.classList.toggle('open', open);
      el.panel.setAttribute('aria-hidden', String(!open));
      el.panel.inert = !open;
      el.fab.setAttribute('aria-expanded', String(open));
      el.fab.setAttribute('aria-hidden', String(open));
      el.fab.inert = open;
      if (open) {
        if (!greeted) {
          const hour=Number(new Intl.DateTimeFormat('es-AR',{hour:'numeric',hourCycle:'h23',timeZone:'America/Argentina/Cordoba'}).format(new Date()));
          const greeting=hour<12?'Buenos días':hour<20?'Buenas tardes':'Buenas noches';
          const name=window.clubcitoName;
          const welcome=node('div','cda-turn');
          const intro = club
            ? 'Te ayudo con beneficios, canjes, pedidos y productos. ¿Qué querés consultar?'
            : 'Puedo ayudarte a elegir, comparar productos y armar o compartir tu carrito. ¿Qué estás buscando?';
          bubble(`${greeting}${name ? ', '+name : ''}. Soy Clubcito. ${intro}`,'bot',welcome);
          el.msgs.appendChild(welcome);greeted=true;
        }
        syncViewport();
        el.input.focus({ preventScroll: true });
        scrollLatest();
      } else if (restore && !blocked()) el.fab.focus({ preventScroll: true });
    }
    function syncOverlays() {
      const obscured = blocked();
      if (obscured && open) setOpen(false, false);
      el.root.classList.toggle('is-obscured', obscured);
      el.root.inert = obscured;
    }
    function setBusy(value) {
      busy = value;
      el.send.disabled = value;
      el.form.setAttribute('aria-busy', String(value));
      el.cancel.hidden = !value;
      el.suggest.querySelectorAll('button').forEach(b => { b.disabled = value; });
      el.msgs.querySelectorAll('button.cda-retry').forEach(b => { b.disabled = value; });
    }
    function bubble(text, who, target) {
      const b = node('div', 'cda-bubble ' + who, text);
      b.setAttribute('aria-label', who === 'user' ? 'Vos' : 'Clubcito');
      if(who==='bot'){const avatar=document.querySelector('#clubcito-header .avatar svg')?.cloneNode(true);if(avatar){avatar.style.cssText='display:block;margin-bottom:8px;color:#c9a24b';b.prepend(avatar);}} target.appendChild(b); return b;
    }
    function newTurn(message) {
      const turn = node('div', 'cda-turn');
      bubble(message, 'user', turn); el.msgs.appendChild(turn);
      while (el.msgs.children.length > 30) el.msgs.firstElementChild.remove();
      scrollLatest(true); return turn;
    }
    function thinking(turn) {
      const box = node('div', 'cda-thinking');
      const dots = node('span', 'cda-wave'); dots.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 3; i++) dots.appendChild(node('span'));
      const label = node('span', '', 'Clubcito está escribiendo…'); label.id = 'clubcito-thinking-status';
      box.append(dots, label); turn.appendChild(box); scrollLatest(); return box;
    }
    function safeImage(value) {
      if (typeof value !== 'string' || value.length > 2000) return null;
      try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && ['res.cloudinary.com', 'i.postimg.cc'].includes(u.hostname) ? u.href : null; } catch { return null; }
    }
    const money = n => typeof n === 'number' && Number.isFinite(n) && n > 0 ? new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 }).format(n) : 'Consultar precio';
    function renderProducts(products, turn) {
      if (!products.length) return;
      const wrap = node('div', 'cda-products');
      for (const p of products) {
        const button = node('button', 'cda-product-card'); button.type = 'button';
        button.setAttribute('aria-label', 'Ver ' + p.titulo);
        const src = safeImage(p.imagen);
        if (src) {
          const img = node('img'); img.src = src; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
          img.addEventListener('error', () => img.remove(), { once: true }); button.appendChild(img);
        }
        const info = node('div', 'info');
        info.appendChild(node('div', 'title', p.titulo));
        info.appendChild(node('div', 'price', 'Lista: ' + money(p.precio)));
        if (p.precioTransferencia !== null && p.precioTransferencia !== undefined) info.appendChild(node('div', 'price', 'Transferencia / efectivo: ' + money(p.precioTransferencia)));
        info.appendChild(node('div', 'meta', [p.bodega, p.categoria, p.disponible === false ? 'Sin stock' : 'Ver disponibilidad en la ficha'].filter(Boolean).join(' · ')));
        button.appendChild(info);
        button.addEventListener('click', () => {
          const event = new CustomEvent('clubcito:product', { detail: { id: p.id }, cancelable: true });
          document.dispatchEvent(event);
          if (event.defaultPrevented) setOpen(false, false);
          else el.feedback.textContent = 'La ficha todavía no está disponible. Buscá el producto en el catálogo o intentá cuando termine de cargar.';
        });
        const row = node('div','cda-turn');
        row.appendChild(button);
        if (p.disponible !== false) {
          const add = node('button','cda-retry','Agregar al carrito');
          add.type = 'button';
          add.setAttribute('aria-label', 'Agregar ' + p.titulo + ' al carrito');
          add.addEventListener('click',async()=>{
            const detail={id:p.id,added:false};
            document.dispatchEvent(new CustomEvent("clubcito:add",{detail}));
            if (detail.pending) {
              add.disabled = true;
              detail.added = await detail.pending.catch(() => false);
              add.disabled = busy;
            }
            el.feedback.textContent=detail.added ? p.titulo+" se agregó al carrito." : "No pude agregarlo. Revisá la disponibilidad en la ficha.";
          });
          row.appendChild(add);
        }
        wrap.appendChild(row);
      }
      if (products.some(p => p.disponible !== false)) {
        const cart = node('button','cda-retry','Ver mi carrito');
        cart.type = 'button';
        cart.onclick = () => {
          setOpen(false, false);
          document.dispatchEvent(new Event('clubcito:cart'));
        };
        wrap.appendChild(cart);
      }
      turn.appendChild(wrap);
    }
    function clientError(code, message, retryable = true, requestId = '') { return Object.assign(new Error(message), { code, retryable, requestId }); }
    const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
    function validateResponse(data, res) {
      if (!record(data) || typeof data.ok !== 'boolean' || typeof data.requestId !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(data.requestId) || typeof data.reply !== 'string' || !data.reply.trim() || data.reply.length > MAX_REPLY) throw clientError('INVALID_RESPONSE', 'Recibí una respuesta incompleta. Intentá de nuevo.');
      if (!data.ok) {
        if (res.ok || !record(data.error) || typeof data.error.code !== 'string' || !/^[A-Z_]{3,64}$/.test(data.error.code) || typeof data.error.message !== 'string' || !data.error.message.trim() || data.error.message.length > MAX_REPLY || typeof data.error.retryable !== 'boolean') throw clientError('INVALID_RESPONSE', 'No pude interpretar el error del servicio.');
        throw clientError(data.error.code, data.error.message, data.error.retryable, data.requestId);
      }
      if (!res.ok) throw clientError('HTTP_ERROR', 'El servicio no pudo completar la consulta.', true, data.requestId);
      const products = data.products ?? [];
      if (!Array.isArray(products) || products.length > 4 || products.some(p => {
        if (!record(p) || typeof p.id !== 'string' || !p.id || p.id.length > 200 || typeof p.titulo !== 'string' || !p.titulo || p.titulo.length > 180) return true;
        if (['precio', 'precioTransferencia'].some(k => p[k] !== undefined && p[k] !== null && (typeof p[k] !== 'number' || !Number.isFinite(p[k]) || p[k] <= 0))) return true;
        return ['categoria', 'bodega', 'imagen'].some(k => p[k] !== undefined && p[k] !== null && typeof p[k] !== 'string') || p.disponible !== undefined && typeof p.disponible !== 'boolean';
      })) throw clientError('INVALID_RESPONSE', 'Recibí datos de productos inválidos. Intentá de nuevo.');
      const destinations = { "/club-clientes.html?tab=compras": "Ir a Mis pedidos", "/club-clientes.html": "Ir al Club de Clientes", "/#reservas": "Ir a Reservas", "/#ubicacion": "Ver datos del local" };
      const action = Object.hasOwn(destinations, data.href) ? { href: data.href, label: destinations[data.href] } : null;
      return { reply: data.reply, products, compared: data.compared === true, action };
    }
    async function readResponse(res, signal) {
      if (!/^application\/json(?:\s*;|$)/i.test(res.headers.get('Content-Type') || '')) {
        void res.body?.cancel().catch(() => {});
        throw clientError('INVALID_CONTENT_TYPE', 'El servicio devolvió una respuesta inesperada. Intentá de nuevo.');
      }
      if (!res.body) throw clientError('EMPTY_RESPONSE', 'El servicio devolvió una respuesta vacía.');
      const reader = res.body.getReader(); let size = 0; const chunks = [];
      try {
        while (true) { signal.throwIfAborted(); const { done, value } = await reader.read(); if (done) break;
          size += value.byteLength;
          if (size > 32768) { void reader.cancel().catch(() => {}); throw clientError('INVALID_RESPONSE', 'La respuesta excedió el tamaño permitido.'); }
          chunks.push(value);
        }
      } finally { reader.releaseLock(); }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const raw = new TextDecoder().decode(bytes);
      if (!raw.trim()) throw clientError('EMPTY_RESPONSE', 'El servicio devolvió una respuesta vacía.');
      let data; try { data = JSON.parse(raw); } catch { throw clientError('INVALID_JSON', 'No pude interpretar la respuesta del servicio. Intentá de nuevo.'); }
      return validateResponse(data, res);
    }
    function saveHistory(message, reply) {
      history.push({ role: 'user', text: message }, { role: 'model', text: reply });
      while (history.length > 8 || history.reduce((sum, h) => sum + h.text.length, 0) > 8000) history.splice(0, 2);
    }
    function presentLocal(result, message) {
      const turn=newTurn(message);
      bubble(result.reply,'bot',turn);
      if(result.products) renderProducts(result.products,turn);
      if(result.share){
        const link=node('a','cda-retry','Compartir por WhatsApp');
        link.href=result.share;link.target='_blank';link.rel='noopener noreferrer';turn.appendChild(link);
      }
      if(result.checkout){
        const button=node('button','cda-retry','Revisar y confirmar pedido');
        button.type='button';button.onclick=()=>{setOpen(false,false);document.dispatchEvent(new Event('clubcito:checkout'));};
        turn.appendChild(button);
      }
      if (result.aspects) {
        const choices = node('div', 'cda-choices');
        for (const aspect of result.aspects) {
          const button = node('button','cda-retry',aspect);
          button.type = 'button';
          button.onclick = () => { if (comparison?.step === 'aspect') void ask(aspect); };
          choices.appendChild(button);
        }
        turn.appendChild(choices);
      }
      if (result.orders) {
        const button = node('button','cda-retry','Abrir Mis pedidos');
        button.type = 'button';
        button.onclick = () => { setOpen(false, false); document.dispatchEvent(new Event('clubcito:orders')); };
        turn.appendChild(button);
      }
      saveHistory(message,result.reply);
      scrollLatest();
    }
    const normalize = value => String(value || '').normalize('NFD').replace(/\p{M}/gu,'')
      .toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const aspects = ['Precio', 'Disponibilidad', 'Características', 'Para regalar'];
    let comparison = null;
    const clubHelp = [
      [/punto|saldo|nivel|beneficio/, 'Sumás puntos cuando el local acredita una compra a tu cuenta. En el local, indicá tu DNI. Consultá la regla vigente y tu saldo en Resumen.'],
      [/canj|premio|recompensa|voucher/, 'Entrá a Canjes para ver qué premios hay y cuántos puntos necesitás. Tus vouchers disponibles también aparecen ahí.'],
      [/pedido|compras|cancel|retiro/, 'Abrí Mis pedidos para ver tus compras. Podés cancelar un pedido web pendiente de pago hasta que esté listo. Si ya pagaste, el local revisa la solicitud. Para pedidos listos hablá con el local.'],
      [/clave|contrasena|iniciar sesion|codigo|registr|correo/, 'Entrá con tu correo y contraseña. Cada inicio de sesión nuevo requiere el código que recibís por correo. Si olvidaste tu contraseña, usá la opción de recuperación.'],
    ];
    function matchingProducts(message, catalog) {
      const query = ' ' + normalize(message) + ' ';
      const names = catalog.map(p => ({product:p,name:normalize(p.titulo)}));
      const exact = names.filter(({name}) => name.length >= 3 && query.includes(' ' + name + ' '));
      if (exact.length >= 2) return exact.slice(0,2).map(entry => entry.product);
      const segments = normalize(message).replace(/^.*?(?:compar[a-z]*|diferencia entre) /,'').split(/ (?:y|con|versus|vs) /);
      const candidates = segments.flatMap(segment => {
        const phrase = segment.replace(/^(?:el|la|los|las|un|una) /,'').replace(/ (?:por|para) .+$/,'');
        if (phrase.length < 4) return [];
        const matches = names.filter(({name}) => (' '+name+' ').includes(' '+phrase+' '));
        return matches.length === 1 ? matches : [];
      });
      return [...new Set([...exact,...candidates].map(entry => entry.product))].slice(0,2);
    }
    const strDescription = p => String(p.descripcion || '').trim().slice(0,115);
    function comparisonResult(products, aspect) {
      const topic = normalize(aspect);
      if (/precio|barat|caro|costo|presupuest/.test(topic)) {
        const [a,b] = products;
        if (a.precio > 0 && b.precio > 0) {
          const delta = Math.abs(a.precio-b.precio);
          return delta ? (a.precio < b.precio ? a.titulo : b.titulo) + ' cuesta ' + money(delta) + ' menos por unidad.' : 'Los dos tienen el mismo precio por unidad.';
        }
        return 'Falta el precio de al menos una opción en el catálogo.';
      }
      if (/stock|disponib/.test(topic)) {
        return products.map(p => p.titulo + ' · ' + (p.disponible ? 'Disponible' : 'Sin stock')).join('\n');
      }
      const details = products.map(p => {
        const info = [p.categoria,p.bodega,p.varietal,String(p.descripcion || '').trim().slice(0,230)].filter(Boolean).join(' · ');
        return p.titulo + ' · ' + (info || 'Sin características publicadas');
      }).join('\n');
      return /regal/.test(topic) ? 'Para elegir un regalo, revisá qué incluye cada opción según su ficha:\n' + details : details;
    }
    function withoutGreeting(reply) {
      return reply.replace(/^(?:[¡!¿\s]*(?:hola|buenos d[ií]as|buenas tardes|buenas noches)(?=[\s!¡,.:?]|$)[!,.\s:]*)+/i,"").trim() || "¿En qué más te ayudo?";
    }
    function canShowCatalog() {
      try { return !sessionStorage.getItem("cda_age_denied") && localStorage.getItem("cda_age_verified") === "true"; }
      catch (_) { return false; }
    }
    async function ask(raw, retryTurn = null, retryPlan = null) {
      if (busy) return false;
      if (typeof raw !== 'string' || !raw.trim()) { el.feedback.textContent = 'Escribí una consulta para enviar.'; return false; }
      if (raw.length > MAX_MESSAGE) { el.feedback.textContent = 'La consulta puede tener hasta 800 caracteres. Acortala para enviarla.'; return false; }
      if (navigator.onLine === false) { el.feedback.textContent = 'No hay conexión de red. Tu mensaje sigue en el campo.'; connection('offline'); return false; }
      const message = raw.trim();
      if (club && !canShowCatalog()) {
        el.feedback.textContent = "Para consultar productos con Clubcito, entrá al catálogo y confirmá tu edad.";
        return false;
      }
      const query = normalize(message);
      let plan = retryPlan;
      const local = {message};
      const comparing = /\b(?:compar\w*|diferencia entre|versus|vs)\b/.test(query);
      if (!retryTurn && comparison && /^(?:cancelar|otra consulta|salir)$/.test(query)) {
        comparison = null;
        local.result = {reply:'Listo. ¿Con qué te ayudo?'};
      } else if (!retryTurn && (comparing || comparison?.step === 'names')) {
        const catalog = {};
        document.dispatchEvent(new CustomEvent('clubcito:catalog',{detail:catalog}));
        setBusy(true);
        const products = await Promise.resolve(catalog.products || []).catch(() => []);
        setBusy(false);
        const matches = matchingProducts(message, products);
        const pair = [...new Map([...(comparing ? [] : comparison?.products || []),...matches].map(p => [p.id,p])).values()].slice(0,2);
        comparison = {products:pair,step:pair.length === 2 ? 'aspect' : 'names'};
        if (!products.length) {
          local.result = {reply:'El catálogo todavía no está disponible. Intentá en un momento.'};
        } else if (pair.length === 2) {
          local.result = {reply:'¿En qué aspecto querés comparar ' + pair.map(p => p.titulo).join(' y ') + '?',aspects};
        } else {
          local.result = {reply:pair.length ? 'Encontré ' + pair[0].titulo + '. ¿Con qué otro producto querés compararlo?' : 'Decime los nombres de los dos productos tal como aparecen en el catálogo.'};
        }
      } else if (!retryTurn && (comparison?.step === 'aspect' || comparison?.step === 'done' && /^(?:y (?:en|por) .+|precio|disponibilidad|stock|caracteristicas|para regalar)$/.test(query))) {
        if (/^(?:si|no|gracias)$/.test(query)) {
          local.result = {reply:'Podés usar «Agregar al carrito» en el producto que elijas. También podés decirme otro aspecto para comparar.'};
        } else {
          const {products} = comparison;
          comparison.step = 'done';
          const names = products.map(p => p.titulo).join(' y ');
          const facts = products.map(p => [p.titulo,p.categoria,p.varietal,strDescription(p)].filter(Boolean).join(' · ')).join(' / ');
          plan = {comparison:products, aspect:message, request:('Compará ' + names + ' por ' + message.slice(0,110) + '. Usá solo el catálogo. Fichas: ' + facts).slice(0,MAX_MESSAGE)};
        }
      }
      if (!plan && !local.result && !retryTurn) {
        document.dispatchEvent(new CustomEvent('clubcito:local',{detail:local}));
      }
      if (local.result && !retryTurn) {
        el.input.value='';el.feedback.textContent='';
        presentLocal(local.result,message);
        return true;
      }
      const help = club && clubHelp.find(([pattern]) => pattern.test(query));
      const requestText = plan?.request || message;
      setBusy(true); el.feedback.textContent = '';
      // Un reintento solo corresponde al último turno fallido. Los anteriores conservan su aviso.
      el.msgs.querySelectorAll('.cda-error .cda-retry').forEach(b => b.remove());
      if (!retryTurn) el.input.value = '';
      el.suggest.replaceChildren();
      const turn = retryTurn || newTurn(message);
      turn.querySelector('.cda-error')?.remove();
      const indicator = thinking(turn);
      const controller = new AbortController(), id = ++sequence;
      active = { id, controller, reason: '' };
      connection('busy');
      const timer = setTimeout(() => { if (active?.id === id) { active.reason = 'TIMEOUT'; controller.abort(); } }, TIMEOUT_MS);
      try {
        const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: requestText, surface:club?'club':'catalogo',
            comparison:plan?.comparison?.map(p => p.id), aspect:plan?.aspect?.slice(0,110),
            profile: {name: ""}, history: history.map(h => ({ ...h })) }), signal: controller.signal, credentials: 'omit', cache: 'no-store', redirect: 'error' });
        const data = await readResponse(res, controller.signal);
        if (active?.id !== id || controller.signal.aborted) throw clientError('REQUEST_CANCELLED', 'Se canceló la consulta.');
        let reply = withoutGreeting(data.reply);
        let {products} = data;
        if (plan?.comparison) {
          products = plan.comparison.map(product => {
            const current = data.products.find(item => item.id === product.id);
            return current?.disponible === false ? {...product,disponible:false} : product;
          });
          if (!data.compared) reply = comparisonResult(products, plan.aspect);
          reply += '\n\n¿Querés agregar alguno al carrito?';
        } else if (help && /fuera de mi alcance|solo puedo ayudarte|disculp/i.test(reply)) {
          reply = help[1];
        }
        saveHistory(message, reply);
        indicator.remove();
        bubble(reply, 'bot', turn);
        if (data.action) {
          const link = node('a', 'cda-retry', data.action.label);
          link.href = data.action.href;
          turn.append(link);
        }
        renderProducts(products, turn);
        connection('success'); scrollLatest();
      } catch (error) {
        if (active?.id !== id) return false;
        const reason = active.reason;
        let err = error;
        if (controller.signal.aborted) err = clientError(reason || 'REQUEST_CANCELLED', reason === 'TIMEOUT' ? 'La respuesta tardó demasiado. Podés reintentar.' : reason === 'NETWORK_ERROR' ? 'Se perdió la conexión. Podés reintentar cuando vuelva.' : 'Cancelaste esta consulta. Podés reintentar.');
        else if (!(error && error.code && typeof error.retryable === 'boolean')) err = clientError('NETWORK_ERROR', 'No pude conectar con Clubcito. Revisá tu conexión y volvé a intentar.');
        indicator.remove();
        if (reason !== 'REQUEST_CANCELLED' && (plan?.comparison || help)) {
          const reply = plan?.comparison ? comparisonResult(plan.comparison, plan.aspect) + '\n\n¿Querés agregar alguno al carrito?' : help[1];
          saveHistory(message, reply);
          bubble(reply, 'bot', turn);
          if (plan?.comparison) renderProducts(plan.comparison, turn);
          connection('success');
          scrollLatest();
          return true;
        }
        const box = node('div', 'cda-error'); box.setAttribute('data-code', err.code);
        box.appendChild(node('p', '', err.message + (err.requestId ? '\nReferencia: ' + err.requestId : '')));
        if (err.retryable) {
          const retry = node('button', 'cda-retry', 'Reintentar consulta'); retry.type = 'button';
          retry.addEventListener('click', () => { if (!busy) void ask(message, turn, plan); }); box.appendChild(retry);
        }
        turn.appendChild(box); connection('error'); scrollLatest();
        console.warn('[clubcito]', { code: err.code, requestId: err.requestId || null });
      } finally {
        clearTimeout(timer); indicator.remove();
        if (active?.id === id) { active = null; setBusy(false); }
      }
      return true;
    }
    el.form.addEventListener('submit', e => { e.preventDefault(); void ask(el.input.value); });
    el.input.addEventListener('input', () => { el.feedback.textContent = ''; });
    el.fab.addEventListener('click', () => setOpen(true));
    el.close.addEventListener('click', () => setOpen(false));
    el.cancel.addEventListener('click', () => { if (active) { active.reason = 'REQUEST_CANCELLED'; active.controller.abort(); } });
    el.track.addEventListener('click', () => {
      // La delegación original abre el modal; si Firebase no inició se explica sin fingir apertura.
      if (club) {
        setOpen(false, false);
        document.dispatchEvent(new Event('clubcito:orders'));
      } else if (document.documentElement.dataset.clubcitoBridge === '1') setOpen(false, false);
      else el.feedback.textContent = 'El seguimiento todavía no cargó. Intentá cuando termine de cargar la página o usá WhatsApp.';
    });
    el.new.addEventListener('click', () => { stick = true; scrollLatest(true); el.msgs.focus({ preventScroll: true }); });
    el.msgs.addEventListener('scroll', () => { stick = el.msgs.scrollHeight - el.msgs.clientHeight - el.msgs.scrollTop < 70; if (stick) el.new.hidden = true; }, { passive: true });
    // Captura solo Escape del chat. Los modales comerciales mantienen su prioridad.
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && open && !blocked() && !e.isComposing) { e.preventDefault(); e.stopImmediatePropagation(); setOpen(false); }
    }, true);
    window.addEventListener('offline', () => { connection('offline'); if (active) { active.reason = 'NETWORK_ERROR'; active.controller.abort(); } });
    window.addEventListener('online', () => connection(busy ? 'busy' : 'ready'));
    window.addEventListener('pagehide', () => { if (active) { active.reason = 'REQUEST_CANCELLED'; active.controller.abort(); } });
    window.addEventListener('pageshow', () => { syncViewport(); syncOverlays(); connection(busy ? 'busy' : lastConnection); });
    document.addEventListener('visibilitychange', () => el.root.classList.toggle('is-page-hidden', document.hidden));
    window.addEventListener('resize', syncViewport, { passive: true });
    window.visualViewport?.addEventListener('resize', syncViewport, { passive: true });
    window.visualViewport?.addEventListener('scroll', syncViewport, { passive: true });
    const observer = new MutationObserver(syncOverlays);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    modalIds.forEach(id => { const target = document.getElementById(id); if (target) observer.observe(target, { attributes: true, attributeFilter: ['class', 'hidden', 'aria-hidden', 'open'] }); });
    suggestions.forEach(q => { const b = node('button', '', q); b.type = 'button'; b.addEventListener('click', () => { if (!busy) void ask(q); }); el.suggest.appendChild(b); });
    syncViewport(); syncOverlays(); setBusy(false); connection('ready'); setOpen(false, false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initClubcito, { once: true });
  else initClubcito();
})();
