import { CHECKOUT_CONFIG as config, andreani } from './checkout-config.js';
import { mountCard, sdk } from './tarjeta.js';
const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const money = (n) =>
  (n / 100).toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: n % 100 ? 2 : 0,
  });
const date = (t) =>
  new Date(t).toLocaleString('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Argentina/Cordoba',
  });
const notice =
  '<p class="buy-notice">Solamente podés pasar a retirar tu compra cuando te avisemos desde Club del Anfitrión por correo electrónico.</p>';
const icons = {
  card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
  shop: '<path d="M3 11v10h18V11M2 10l2-7h16l2 7q-2 5-5 1-2 4-5 0-3 4-5 0-3 4-5-1ZM9 21v-6h6v6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
};
const icon = (k) =>
  `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</svg>`;
export function totals(data, mode) {
  const sub = data.lines.reduce((sum, i) => sum + i[mode] * i.qty, 0);
  const c = data.coupon;
  const discount = !c
    ? 0
    : Math.min(
        sub,
        c.tipo === 'porcentaje' ? Math.round((sub * c.valor) / 10000) * 100 : Math.round(c.valor * 100),
      );
  return { sub, discount, total: sub - discount };
}
const fields = {
  nombre: [
    'Nombre y apellido',
    'name',
    'text',
    'Ej. Valentina López',
    /^\S+\s+\S+/,
    'Completá nombre y apellido.',
    100,
  ],
  dni: [
    'DNI de quien retira',
    'off',
    'numeric',
    'Sin puntos',
    /^\d{7,8}$/,
    'Ingresá 7 u 8 dígitos sin puntos.',
    8,
  ],
  telefono: [
    'WhatsApp o teléfono',
    'tel',
    'tel',
    'Con código de área',
    /^(?=(?:\D*\d){8,15}\D*$)[+\d() -]+$/,
    'Revisá el teléfono y el código de área.',
    30,
  ],
  email: [
    'Correo electrónico',
    'email',
    'email',
    'tu@correo.com',
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    'Ingresá un correo válido para recibir los avisos.',
    160,
  ],
  domicilio: [
    'Domicilio',
    'street-address',
    'text',
    'Calle y número',
    /.{4,}/,
    'Completá la dirección.',
    150,
  ],
  cp: ['Código postal', 'postal-code', 'numeric', 'CP', /^\d{4}$/, 'Revisá el CP.', 4],
};
export function mountCheckout(dialog, ctx) {
  const { data, user } = ctx;
  const items = data.lines.map(({ id, qty }) => ({ id, qty }));
  const pendingKey = 'cda_pago_' + data.owner;
  let saved;
  try {
    saved = user && JSON.parse(localStorage.getItem(pendingKey));
  } catch {}
  let step = saved ? 6 : ctx.mode ? 2 : 1,
    mode = saved?.mode || ctx.mode || 'card',
    method = 'card',
    busy = false;
  let contact = { nombre: user?.displayName || '', email: user?.email || '' },
    tokenize,
    card,
    quote,
    result,
    attempt = saved?.id;
  let warning = '',
    sent = false;
  const $ = (s) => dialog.querySelector(s);
  const total = () => totals(data, mode).total;
  const online = () => mode === 'card';
  function summary() {
    const { sub, discount, total } = totals(data, mode);
    return `<h3>Tu pedido</h3>${data.lines.map((i) => `<div class="buy-line"><img src="${esc(i.image || '/og-club-del-anfitrion.jpg')}" width="56" height="56" alt=""><div>${esc(i.title)}<small>${i.qty} × ${money(i[mode])}</small></div><strong>${money(i[mode] * i.qty)}</strong></div>`).join('')}
      <div class="buy-row">Subtotal <span>${money(sub)}</span></div>
      ${data.coupon ? `<div class="buy-row">Cupón ${esc(data.coupon.codigo)} <span>− ${money(discount)}</span></div>` : ''}
      <div class="buy-row">Retiro en el local <span>Gratis</span></div>
      <div class="buy-row buy-total">Total <span>${money(total)}</span></div>`;
  }
  function choice(k, title, desc) {
    return `<button class="buy-choice" type="button" data-mode="${k}" aria-pressed="${mode === k}">
      ${k === 'card' ? '<small class="buy-new">NUEVO</small>' : ''}
      <span class="buy-row">${icon(k === 'card' ? 'card' : 'shop')} ${k === 'card' ? '<small>Recomendado</small>' : ''}</span>
      <strong>${title}</strong><span>${desc}</span>
      ${k === 'card' ? '<small>Crédito, débito o dinero en cuenta con Mercado Pago, según disponibilidad.</small>' : ''}
      <span class="buy-row"><b>${money(totals(data, k).total)}</b><i></i></span></button>`;
  }
  function input(key) {
    const [label, auto, mode, placeholder, , , max] = fields[key];
    return `<label>${label}<input id="buy-${key}" data-field="${key}" autocomplete="${auto}" type="${['tel', 'email'].includes(mode) ? mode : 'text'}" inputmode="${mode}" maxlength="${max}" placeholder="${placeholder}" value="${esc(contact[key])}" required aria-describedby="err-${key}"><small id="err-${key}"></small></label>`;
  }
  function validate(el) {
    const k = el.dataset.field;
    const ok = fields[k][4].test(el.value.trim()) && el.validity.valid;
    el.setAttribute('aria-invalid', !ok);
    el.nextElementSibling.textContent = ok ? '' : fields[k][5];
    return ok;
  }
  const swap =
    '<button type="button" data-do="reserve" class="buy-link">Reservar y pagar en el local</button>';
  function content() {
    switch (step) {
      case 1:
        return (
          choice(
            'card',
            'Pagar ahora y confirmar',
            'Confirmás tu producto al instante y lo pasás a buscar cuando te avisemos.',
          ) +
          choice(
            'local',
            'Reservar y pagar en el local',
            'Te separamos el pedido y abonás cuando retirás en Córdoba 1309, Bell Ville.',
          )
        );
      case 2:
        return `<p class="buy-place">${icon('shop')} Retiro en Córdoba 1309, Bell Ville</p>
        <div class="buy-grid contact">${['nombre', 'dni', 'telefono', 'email'].map(input).join('')}
        ${config.ENVIOS_ANDREANI_ACTIVO ? input('domicilio') + input('cp') : ''}</div>
        <p>Pedimos el DNI para validar el retiro. Al correo te mandamos el comprobante y el aviso de retiro.</p>`;
      case 3:
        return `<div class="buy-switch"><button data-do="card" aria-pressed="${method === 'card'}">Tarjeta</button>
        <button data-do="account" aria-pressed="${method === 'account'}">Dinero en cuenta</button></div>
        ${
          method === 'card'
            ? '<div id="card-entry"></div><p>Crédito o débito en un pago. Mercado Pago valida la tarjeta antes de la revisión.</p>'
            : '<div id="paymentBrick_container">' +
              (config.ACCOUNT_MONEY
                ? ''
                : 'El pago con saldo todavía no está habilitado. Elegí tarjeta o reservá para pagar en el local.') +
              '</div>'
        }${swap}`;
      case 4:
        return `<h3>${online() ? 'Pago con Mercado Pago' : 'Reserva con pago en el local'}</h3>
        <p>${online() ? esc(card.label) + (card.last ? ' · •••• ' + esc(card.last) + ' · Un pago' : '') : 'Abonás al retirar en Córdoba 1309, Bell Ville.'}</p>
        <h3>Retira ${esc(contact.nombre)}</h3><p>DNI ${esc(contact.dni)} · ${esc(contact.telefono)}<br>${esc(contact.email)}</p>
        ${notice}`;
      case 5:
        return `<p>Pedido #${esc(result.numero)} · ${money(Math.round(result.total * 100))}</p>
        <div class="buy-code">Código de retiro <b>${esc(result.codigo)}</b></div>
        ${result.reserva_expira_at ? '<p>Reservado hasta el ' + date(result.reserva_expira_at) + '. Pagás al retirar.</p>' : ''}
        ${notice}<p>Presentá tu DNI y este código en Córdoba 1309, Bell Ville.</p>
        <a class="buy-link" href="/club-clientes.html?tab=compras">Seguí tu pedido en el Club →</a>`;
      case 6:
        return `<p>${online() ? 'Antes de volver a pagar, consultá si Mercado Pago acreditó el cobro. Para cambiar de medio, primero vamos a pedir la cancelación del intento anterior.' : 'Volvé a consultar la reserva con el mismo identificador.'}</p>
        ${online() ? '<button class="buy-link" data-do="change">Cancelar y elegir otro medio</button>' + swap : ''}`;
    }
  }
  function render() {
    if (tokenize) {
      tokenize.clear();
      tokenize = null;
    }
    const steps = online() ? [1, 2, 3, 4] : [1, 2, 4];
    const titles = [
      '',
      'Elegí cómo querés resolver tu compra',
      'Datos de quien retira',
      'Elegí cómo pagar',
      'Revisá tu pedido',
      result?.estado_pago === 'aprobado' ? '¡Pago acreditado!' : '¡Reserva confirmada!',
      online() ? 'Pago en revisión' : 'Estamos verificando tu reserva',
    ];
    const actions = [
      '',
      'Continuar',
      online() ? 'Ir al pago' : 'Revisar reserva',
      'Revisar pedido',
      online() ? 'Confirmar pedido' : 'Confirmar reserva',
      'Seguir comprando',
      'Consultar estado',
    ];
    dialog.innerHTML = `<div class="buy-shell">
      <div class="buy-head"><button data-do="back">${icon('back')} ${step === 1 ? 'Carrito' : step >= 5 ? 'Tienda' : 'Volver'}</button>
      <div>Club <em>del</em> Anfitrión</div><span>${icon('lock')} Compra segura</span></div>
      <div class="buy-layout ${step >= 5 ? 'solo' : ''}"><section>
      ${step < 5 ? `<ol>${steps.map((i) => `<li class="${i < step ? 'done' : ''}" ${i === step ? 'aria-current="step"' : ''}><span>${step > i ? '✓' : steps.indexOf(i) + 1}</span>${['', 'Modalidad', 'Datos', 'Pago', 'Revisión'][i]}</li>`).join('')}</ol>` : ''}
      <h2 tabindex="-1">${titles[step]}</h2><div role="alert">${esc(warning)}</div>${content()}
      </section>
      ${step < 5 ? `<aside class="${step === 4 ? 'review' : ''}">${summary()}</aside>` : ''}
      <div class="buy-bar"><div><small>Total</small><b>${money(result ? Math.round(result.total * 100) : total())}</b></div><button class="buy-next" data-do="next" ${step === 3 && method === 'account' && !config.ACCOUNT_MONEY ? 'disabled' : ''}>${actions[step]}</button></div>
      </div></div>`;
    dialog.scrollTop = 0;
    if (step === 2)
      for (const el of dialog.querySelectorAll('[data-field]')) {
        el.oninput = () => {
          contact[el.dataset.field] = el.value;
          if (el.getAttribute('aria-invalid') === 'true') validate(el);
        };
        el.onblur = () => validate(el);
      }
    if (step === 3 && method === 'card') {
      tokenize = mountCard($('#card-entry'), contact.dni);
      if (config.MP_PUBLIC_KEY.startsWith('PEGAR_')) {
        for (const input of dialog.querySelectorAll('#card-entry input')) input.disabled = true;
        $('.buy-next').disabled = true;
        $('[role=alert]').textContent =
          'El pago online todavía no está habilitado. Podés reservar y pagar en el local.';
      }
    }
    if (step === 3 && method === 'account' && config.ACCOUNT_MONEY)
      config.ACCOUNT_MONEY.mount($('#paymentBrick_container'), total() / 100, sdk);
    $('h2').focus({ preventScroll: true });
  }
  function error(msg) {
    const alert = $('[role=alert]');
    alert.textContent = msg;
    alert.scrollIntoView({ block: 'center' });
  }
  async function request(payload, isPayment) {
    const path = isPayment ? config.MP_PAYMENT_ENDPOINT : '/.netlify/functions/cuentas?op=createPickupOrder';
    const auth = await user.getIdToken();
    sent = true;
    const res = await fetch(config.API_ORIGIN + path, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: payload }),
      signal: AbortSignal.timeout(24000),
    });
    const body = await res.json();
    if (!res.ok || !body.data) {
      if (body.error?.details?.pending) {
        attempt = body.error.details.pending;
        mode = 'card';
        remember();
        step = 6;
      } else if (res.status < 500 && (step !== 6 || res.status === 404)) {
        forget();
        sent = false;
        if (step === 6) {
          step = 1;
          render();
        }
      }
      throw Error(body.error?.message || 'No pudimos verificar la operación.');
    }
    return body.data;
  }
  function remember() {
    localStorage.setItem(pendingKey, JSON.stringify({ id: attempt, mode }));
  }
  function forget() {
    localStorage.removeItem(pendingKey);
    attempt = null;
  }
  async function confirm(action) {
    if (step === 4 && !ctx.valid()) throw Error('Cambió el carrito. Volvé a revisarlo antes de confirmar.');
    attempt ??= crypto.randomUUID();
    remember();
    const payload = { clientRequestId: attempt };
    if (step === 4)
      Object.assign(payload, contact, {
        items,
        cuponCodigo: data.coupon?.codigo || '',
        total_centavos: total(),
        tipo_entrega: quote ? 'envio_andreani' : 'retiro_local',
        cotizacion_envio: quote || null,
      });
    if (step === 6) payload.action = action === 'next' ? 'status' : 'cancel';
    else if (online())
      Object.assign(payload, {
        token: card.token,
        payment_method_id: card.payment_method_id,
        issuer_id: card.issuer_id,
        installments: card.installments,
        payer: { email: contact.email, identification: card.identification },
      });
    const r = await request(payload, online() || step === 6);
    if (!dialog.isConnected) return;
    card = null;
    if (['pendiente', 'in_process'].includes(r.estado_pago)) {
      step = 6;
      warning =
        action === 'next'
          ? 'Todavía no se acreditó el pago. Conservamos tu carrito.'
          : 'Mercado Pago todavía no confirmó la cancelación. No iniciamos otro cobro.';
    } else {
      forget();
      if (r.estado_pago === 'rechazado') {
        warning =
          action === 'next'
            ? 'Mercado Pago rechazó el pago. Probá con otro medio o reservá para pagar en el local.'
            : 'El intento anterior quedó cancelado.';
        if (action === 'reserve') mode = 'local';
        step = contact.dni ? (online() ? 3 : 4) : 2;
      } else if (['cancelado', 'vencido'].includes(r.estado)) {
        step = 1;
        warning = 'La reserva ya no está vigente.';
      } else {
        result = r;
        step = 5;
        ctx.complete(r.items || items);
      }
    }
    render();
  }
  function back() {
    if (busy) return;
    warning = '';
    card = null;
    if (step === 1 || step >= 5) return ctx.exit(step === 1);
    step = step === 4 && !online() ? 2 : step - 1;
    render();
  }
  async function act(btn) {
    if (busy) return;
    const action = btn.dataset.do;
    if (action === 'back') return back();
    warning = '';
    if (btn.dataset.mode) {
      mode = btn.dataset.mode;
      for (const b of dialog.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b === btn);
      $('aside').innerHTML = summary();
      $('.buy-bar b').textContent = money(total());
      return;
    }
    if (action === 'account' || action === 'card') {
      if (action !== method) {
        method = action;
        render();
      }
      return;
    }
    if (action === 'reserve' && step === 3) {
      mode = 'local';
      step = 4;
      render();
      return;
    }
    if (step === 5) return ctx.exit(false);
    busy = true;
    sent = false;
    dialog.querySelectorAll('input').forEach((el) => (el.readOnly = true));
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Un momento…';
    dialog.setAttribute('aria-busy', 'true');
    try {
      if (step === 1) {
        if (!user) return ctx.login(mode);
        step = 2;
      } else if (step === 2) {
        const invalid = [...dialog.querySelectorAll('[data-field]')].filter((el) => !validate(el));
        if (invalid.length) {
          invalid[0].focus();
          return;
        }
        for (const k in contact) contact[k] = contact[k].trim();
        if (config.ENVIOS_ANDREANI_ACTIVO)
          quote = await andreani.cotizar(contact.domicilio, contact.cp, items);
        step = online() ? 3 : 4;
      } else if (step === 3) {
        if (!total()) throw Error('Con este descuento el total es cero. Elegí la reserva en el local.');
        card = await (method === 'card' ? tokenize() : config.ACCOUNT_MONEY.authorize());
        if (!card) return;
        step = 4;
      } else {
        await confirm(action);
        return;
      }
      render();
    } catch (e) {
      if (sent && attempt) {
        step = 6;
        warning = 'No pudimos confirmar el resultado. Consultá el estado antes de reintentar.';
        render();
      } else error(e.message || 'No pudimos continuar. Reintentá.');
    } finally {
      busy = false;
      dialog.querySelectorAll('input').forEach((el) => (el.readOnly = false));
      dialog.removeAttribute('aria-busy');
      btn.disabled = false;
      btn.textContent = label;
    }
  }
  dialog.onclick = (e) => {
    const btn = e.target.closest('[data-do],[data-mode]');
    if (btn) act(btn);
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    back();
  };
  dialog.onkeydown = (e) => {
    if (e.key === 'Enter' && e.target.matches('input')) {
      e.preventDefault();
      $('.buy-next').click();
    }
  };
  render();
  ctx.profile?.then((p) => {
    if (!p || !dialog.isConnected) return;
    for (const [k, v] of Object.entries({
      nombre: [p.nombre, p.apellido].filter(Boolean).join(' '),
      dni: p.dni,
      telefono: p.telefono,
      email: p.email,
    })) {
      if (!v || contact[k] || document.activeElement === $('#buy-' + k)) continue;
      contact[k] = String(v);
      if ($('#buy-' + k)) $('#buy-' + k).value = contact[k];
    }
  });
}
