import { CHECKOUT_CONFIG } from './checkout-config.js';
const escape = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const fmt = (t) =>
  t
    ? new Date(t.toMillis?.() ?? t).toLocaleString('es-AR', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'America/Argentina/Cordoba',
      })
    : '';
const labels = {
  aprobado: 'Aprobado',
  a_pagar_en_local: 'A pagar en el local',
  pendiente: 'Pendiente',
  in_process: 'En revisión',
  rechazado: 'Rechazado',
  recibido: 'Recibido',
  preparando: 'En preparación',
  listo_para_retirar: 'Listo para retirar',
  despachado: 'Despachado',
  en_camino: 'En camino',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
  vencido: 'Reserva vencida',
};
export const paymentLabel = (p) => labels[p.estado_pago] || p.pagoEstado;
export function timeline(p) {
  if (['vencido', 'cancelado', 'no_retirado'].includes(p.estado)) return '';
  const shipping =
    p.tipo_entrega === 'envio_andreani' ||
    (!p.tipo_entrega && p.tipoEntrega !== 'retiro' && !!(p.envio || p.codigoSeguimiento));
  const steps = [
    ['recibido', 'Recibimos tu compra'],
    ['preparando', 'Preparando tu pedido'],
    ...(shipping
      ? [
          ['despachado', 'Despachado'],
          ['en_camino', 'En camino'],
        ]
      : [['listo_para_retirar', 'Listo para retirar en el local']]),
    ['entregado', 'Entregado'],
  ];
  const legacy = {
    listo: 'listo_para_retirar',
    listo_retiro: 'listo_para_retirar',
    retirado: 'entregado',
    en_preparacion: 'preparando',
    enviado: 'despachado',
  };
  const index = steps.findIndex(([key]) => key === (p.estado_logistico || legacy[p.estado] || p.estado));
  const pending = ['pendiente', 'in_process'].includes(p.estado_pago);
  const history = p.historial_estados || [];
  const tracking = p.tracking_number || '';
  const detail = shipping
    ? escape([p.carrier, tracking].filter(Boolean).join(' · ')) +
      (/^https:\/\//.test(p.tracking_url)
        ? ` <a href="${escape(p.tracking_url)}" target="_blank" rel="noopener">Seguí tu envío ↗</a>`
        : '')
    : 'Córdoba 1309, Bell Ville';
  return `<ol class="cda-track" aria-label="Seguimiento del pedido">${steps
    .map(([key, label], i) => {
      const event = history.find(
        (h) =>
          h.estado_logistico === key &&
          (key !== 'recibido' || ['aprobado', 'a_pagar_en_local'].includes(h.estado_pago)),
      );
      const time = event?.at || (!i && !pending ? p.creadoMs || p.creadoEn : null);
      const current = i === Math.max(0, index);
      const note = !i
        ? pending
          ? 'Esperá la acreditación'
          : p.reserva_expira_at
            ? 'Reserva hasta el ' + fmt(p.reserva_expira_at)
            : ''
        : i === 2
          ? detail
          : '';
      return `<li class="${i < index ? 'complete' : ''}" ${current ? 'aria-current="step"' : ''}>
      <span>${i < index ? '✓' : i + 1}</span><div>${!i && pending ? 'Estamos verificando el pago' : label}
      ${time ? '<small>' + fmt(time) + '</small>' : ''}${note ? '<small>' + note + '</small>' : ''}</div></li>`;
    })
    .join('')}</ol>`;
}
export function adminOrder(p, money, getFee) {
  const id = escape(p.id);
  const paid = p.estado_pago === 'aprobado';
  const local = p.estado_pago === 'a_pagar_en_local' && !['cancelado', 'vencido'].includes(p.estado);
  const button = (key, label) =>
    `<button data-order="${id}" data-code="${escape(p.codigoRetiro)}" data-pickup="${key}">${label}</button>`;
  const actions = [];
  if (p.estado === 'confirmado') actions.push(button('preparar', 'Pasar a preparando'));
  if (p.estado === 'preparando') actions.push(button('listo', 'Avisar por correo que está listo'));
  if (p.estado === 'listo_retiro') {
    actions.push(button('reenviar', 'Reenviar aviso de retiro'));
    if (paid) actions.push(button('entregar', 'Marcar como entregado'));
  }
  if (local)
    actions.push(
      `<label>Medio de pago <select data-pickup-payment="${id}"><option value="">Elegí un medio</option><option value="efectivo">Efectivo</option><option value="transferencia">Transferencia</option><option value="debito">Débito</option><option value="credito">Crédito</option><option value="qr">QR</option><option value="otro">Otro</option></select></label>`,
      button('pagar', 'Registrar pago recibido'),
      `<button data-cancel="${id}">Cancelar reserva</button>`,
    );
  let info = '';
  if (paid && p.mp_id) {
    const { porcentaje, fijo, ivaPorcentaje } = CHECKOUT_CONFIG.MP_FEE_CONFIG;
    const fee = ((p.total * porcentaje) / 100 + fijo) * (1 + ivaPorcentaje / 100);
    const note = Number.isFinite(porcentaje)
      ? 'Comisión estimada ' + money(fee) + ' · Neto estimado ' + money(p.total - fee)
      : 'Sin tarifa configurada';
    info = `<p>Mercado Pago · ${note}<span id="fee-${id}"></span></p>`;
    getFee(p.id)
      .then((value) => {
        const el = document.getElementById('fee-' + p.id);
        if (el && Number.isFinite(value))
          el.textContent = ' · Descuento informado por Mercado Pago ' + money(value);
      })
      .catch(() => {});
    if (!p.correo_compra_enviado) {
      info += '<p>Comprobante pendiente. Verificá el envío en EmailJS antes de reintentar.</p>';
      actions.push(button('reintentar_correo', 'Reintentar comprobante'));
    }
  }
  if (p.estado === 'pendiente_pago')
    info += '<p>Esperá la verificación de Mercado Pago antes de preparar el pedido.</p>';
  const state = ['cancelado', 'vencido'].includes(p.estado) ? p.estado : p.estado_logistico;
  return `<article class="order-card pickup-admin"><div class="pickup-head"><div><small>PEDIDO #${escape(p.numero)} · ${fmt(p.creadoEn)}</small><h3>Retiro ${escape(p.codigoRetiro)}</h3></div><span>${escape(labels[state])}</span></div>
    <p><strong>${escape(p.cliente.nombre)}</strong> · DNI ${escape(p.dni)} · ${[p.cliente.telefono, p.cliente.email].filter(Boolean).map(escape).join(' · ')}</p>
    <p>${p.items.map((i) => escape(i.titulo) + ' × ' + i.qty).join(' · ')}</p>
    <p><strong>${money(p.total)}</strong> · Pago ${escape(paymentLabel(p))} · Logística ${escape(labels[state])} · ${Number(p.puntosAcreditados) || 0} puntos</p>
    ${p.reserva_expira_at ? '<p>Reserva hasta el ' + fmt(p.reserva_expira_at) + '</p>' : ''}
    ${p.aviso_retiro_enviado_at ? '<p>Último aviso de retiro · ' + fmt(p.aviso_retiro_enviado_at) + '</p>' : ''}
    ${p.aviso_error || p.aviso_en_curso ? '<p>Verificá en EmailJS el resultado del último aviso.</p>' : ''}
    ${info}${p.motivoCancelacion ? '<p class="pickup-alert">' + (p.cancelacionSolicitada ? 'Solicitud de cancelación · ' : '') + escape(p.motivoCancelacion) + '</p>' : ''}
    <div class="pickup-actions">${actions.join('')}<button data-wa="${id}">WhatsApp</button></div></article>`;
}
