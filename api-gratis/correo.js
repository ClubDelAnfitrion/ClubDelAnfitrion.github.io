const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { HttpsError } = require('./operaciones');
const { transition } = require('./estados');
const db = getFirestore();
const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const money = (v) => Number(v).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
function jpg(source) {
  const fallback = 'https://clubdelanfitrion.com.ar/og-club-del-anfitrion.jpg';
  try {
    const u = new URL(source, 'https://clubdelanfitrion.com.ar/');
    if (!source || u.protocol !== 'https:' || u.username || u.password) return fallback;
    const local = { '4dbknkLZ': 'interior', FRyg3XB3: 'atencion', JnSVDJSL: 'picada' }[
      u.pathname.split('/')[1]
    ];
    if (u.hostname === 'i.postimg.cc' && typeof local === 'string')
      return 'https://clubdelanfitrion.com.ar/' + local + '-480.jpg';
    if (u.hostname === 'res.cloudinary.com' && u.pathname.includes('/image/upload/')) {
      u.pathname =
        u.pathname
          .replace(/\/image\/upload\/(?:[^/]+\/)*(?=v\d+\/)/, '/image/upload/')
          .replace('/image/upload/', '/image/upload/c_fill,w_128,h_128,f_jpg/')
          .replace(/\.(png|webp|avif|jpe?g)$/i, '') + '.jpg';
    } else if (u.hostname === 'clubdelanfitrion.com.ar') u.pathname = u.pathname.replace(/\.avif$/i, '.jpg');
    if (!/\.jpg$/i.test(u.pathname)) return fallback;
    return u.origin + u.pathname;
  } catch {
    return fallback;
  }
}
function template(p, ready) {
  const date = new Date().toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const row = (label, value) =>
    `<tr><td colspan="2" style="padding:8px 0">${label}</td><td align="right">${value}</td></tr>`;
  const subject = (ready ? 'Tu pedido está listo para retirar' : 'Pago acreditado') + ' · Pedido ' + p.numero;
  const html = `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" bgcolor="#140b0c" style="font:15px/1.5 Inter,Arial,sans-serif;color:#efe6d8"><tr><td align="center" style="padding:16px 6px">
  <table role="presentation" width="100%" bgcolor="#26161a" style="max-width:600px;border-radius:16px;color:#efe6d8" cellpadding="0" cellspacing="0"><tr><td style="padding:24px 16px">
  <div style="color:#e6cf9c;letter-spacing:2px;font-size:12px">CLUB DEL ANFITRIÓN</div>
  <h1 style="font:28px Fraunces,Georgia,serif">${ready ? '¡Ya podés retirar tu pedido!' : 'Pago acreditado'}</h1>
  Hola, ${esc(p.cliente.nombre)}. Pedido #${esc(p.numero)} · ${date}<br>
  Código de retiro <strong style="color:#e6cf9c;font-size:20px">${esc(p.codigoRetiro)}</strong>
  <p>${p.estado_pago === 'aprobado' ? 'Pago recibido' : 'Pagás en el local'}</p>
  <div style="padding:16px;background:#140b0c;border-left:3px solid #c9a24b">${ready ? 'Acercate con tu DNI y el código de retiro.' : 'Solamente podés pasar a retirar tu compra cuando te avisemos desde Club del Anfitrión por correo electrónico.'}<br>Córdoba 1309, Bell Ville, Córdoba (CP 2550)</div>
  <table role="presentation" width="100%" style="margin:16px 0;color:#efe6d8" cellpadding="0" cellspacing="0">
  ${p.items
    .map(
      (
        i,
      ) => `<tr><td width="64" style="padding:8px 0"><img width="64" height="64" style="display:block;object-fit:cover;border-radius:12px" src="${esc(jpg(i.imagen))}" alt=""></td>
  <td style="padding:8px;overflow-wrap:anywhere">${esc(i.titulo)}<br>${i.qty} × ${money(i.precio)}</td><td align="right">${money(i.qty * i.precio)}</td></tr>`,
    )
    .join('')}
  ${row('Subtotal', money(p.subtotal))}${p.cuponCodigo ? row('Cupón ' + esc(p.cuponCodigo), '− ' + money(p.descuento)) : ''}
  ${row('<strong>' + (p.estado_pago === 'aprobado' ? 'Total abonado' : 'Total a pagar') + '</strong>', '<strong>' + money(p.total) + '</strong>')}
  </table><a style="color:#e6cf9c" href="https://clubdelanfitrion.com.ar/club-clientes.html?tab=compras">Ver mis compras</a>
  <p style="font-size:13px">+54 9 3537 51-3148 · clubdelanfitrion@gmail.com</p></td></tr></table></td></tr></table>`;
  return { subject, html, to_email: p.cliente.email, to_name: p.cliente.nombre };
}
const fail = (message) => {
  throw new HttpsError('failed-precondition', message);
};
async function notify(ref, action, operator) {
  const ready = ['listo', 'reenviar'].includes(action);
  const lock = ready ? 'aviso_en_curso' : 'correo_en_curso';
  const p = await db.runTransaction(async (tx) => {
    const p = (await tx.get(ref)).data();
    if (!p?.cliente?.email || p.cdaPedidoVersion !== 2) fail('Falta el correo del pedido.');
    if (!ready && p.correo_compra_enviado) return;
    if (p[lock]) {
      if (action === 'compra') return;
      if (Date.now() - p[lock] < 120000) fail('Ya estamos enviando el correo.');
    }
    if (ready) {
      if (
        (action === 'listo' ? p.estado !== 'preparando' : p.estado !== 'listo_retiro') ||
        p.reserva_expira_at?.toMillis() <= Date.now()
      )
        fail('Revisá el estado de la preparación y la vigencia del pedido.');
    } else if (p.estado_pago !== 'aprobado' || !p.mp_id) fail('Pago sin acreditar.');
    tx.update(ref, { [lock]: Date.now(), ...(!ready && { correo_pendiente: false }) });
    return p;
  });
  if (!p) return { ok: true };
  const env = process.env;
  const secret = env.EMAILJS_PRIVATE_KEY || env.CDA_EMAILJS_PRIVATE_KEY;
  const template_id = env.EMAILJS_ORDER_TEMPLATE_ID;
  const res =
    secret &&
    template_id &&
    (await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(7000),
      body: JSON.stringify({
        service_id: env.EMAILJS_SERVICE_ID || 'service_9erujyh',
        template_id,
        user_id: env.EMAILJS_PUBLIC_KEY || 'MgfqJouhVvsy4VAab',
        accessToken: secret,
        template_params: template(p, ready),
      }),
    }).catch(() => null));
  // Si se perdió la respuesta, exigir revisión manual antes de repetir el envío.
  if (!res?.ok) {
    const uncertain = res === null;
    await ref.update({
      [lock]: null,
      ...(!ready && { correo_pendiente: !uncertain }),
      [ready ? 'aviso_error' : 'correo_error']: uncertain ? 'verificar' : 'rechazado',
    });
    fail(
      uncertain
        ? 'Verificá en EmailJS si llegó antes de reenviar.'
        : 'EmailJS no aceptó el correo. Revisá la configuración.',
    );
  }
  await db.runTransaction(async (tx) => {
    const order = (await tx.get(ref)).data();
    const at = FieldValue.serverTimestamp();
    if (ready) {
      tx.update(
        ref,
        transition(
          order,
          {
            estado: 'listo_retiro',
            estado_logistico: 'listo_para_retirar',
            aviso_retiro_enviado_at: at,
            aviso_en_curso: null,
            aviso_error: null,
          },
          action,
        ),
      );
      require('./pedidos').updatePublicStatus(tx, p, 'listo_retiro');
    } else
      tx.update(ref, {
        correo_compra_enviado: true,
        correo_en_curso: null,
        correo_error: null,
        correo_compra_enviado_at: at,
      });
    tx.set(db.collection('auditoria_admin').doc(), {
      pedidoId: ref.id,
      operador: operator,
      accion: action,
      creadoEn: at,
    });
  });
  return { ok: true };
}
module.exports = { notify, template, jpg };
