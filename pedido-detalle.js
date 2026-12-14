const money = new Intl.NumberFormat('es-AR', {style:'currency', currency:'ARS'});
const date = new Intl.DateTimeFormat('es-AR', {dateStyle:'medium', timeStyle:'short', timeZone:'America/Argentina/Cordoba'});
export const orderStatus = {
  pendiente_confirmacion:'Pendiente de confirmación', pendiente_pago:'Pendiente de pago', esperando_transferencia:'Esperando pago',
  confirmado:'Aceptado', pago_confirmado:'Pago confirmado', preparando:'En preparación', en_camino:'En camino',
  listo_retiro:'Listo para retirar', entregado:'Entregado', retirado:'Retirado', cancelado:'Cancelado', vencido:'Vencido',
};
const payments = {
  efectivo:'Efectivo', transferencia:'Transferencia', debito:'Tarjeta de débito', credito:'Tarjeta de crédito',
  qr:'QR', otro:'Otro medio', local:'En el local', mercadopago:'Mercado Pago',
};

function node(tag, value, style) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (style) element.className = style;
  return element;
}

function amount(value) {
  return value == null ? 'Sin registrar' : money.format(Number(value) || 0);
}

function itemId(item) {
  return item.id || item.productoId || item.productId;
}

export function showOrderDetail(order) {
  const dialog = node('dialog', undefined, 'order-detail-dialog');
  dialog.setAttribute('aria-labelledby','order-detail-heading');
  const header = node('header'), status = node('p', orderStatus[order.estado] || order.estado || 'Estado sin registrar','order-detail-state');
  const title = node('h2','Detalle de la compra');
  title.id = 'order-detail-heading';
  const form = node('form');
  form.method = 'dialog';
  const close = node('button','Cerrar');
  form.append(close);
  header.append(status,title,form);
  const columns = node('div',undefined,'order-detail-columns');
  const items = node('section'), info = node('aside');
  items.append(node('h3','Productos'));
  const available = [];
  for (const row of order.items || []) {
    const id = itemId(row);
    const qty = Number(row.qty ?? row.cantidad) || 0;
    const name = row.titulo || row.nombre || 'Producto';
    const card = node('article',undefined,'order-detail-item');
    const link = id && node('a');
    if (link) {
      link.href = '/index.html?producto=' + encodeURIComponent(id);
      link.setAttribute('aria-label','Ver ' + name);
      if (qty > 0) available.push([id,qty]);
    }
    const image = row.imagen || row.imagenUrl;
    if (/^https:\/\//.test(image || '')) {
      const img = node('img');
      img.src = image;
      img.alt = name;
      (link || card).append(img);
    } else if (link) link.textContent = 'Ver producto';
    if (link) card.append(link);
    const text = node('div');
    text.append(node('strong',name),node('p', qty + ' × ' + amount(row.precio ?? row.unitario)));
    card.append(text);
    items.append(card);
  }

  if (available.length) {
    const link = node('a','Volver a comprar','order-detail-buy');
    link.href = '/#' + new URLSearchParams({carrito:JSON.stringify(available)});
    link.addEventListener('click', () => dialog.close());
    items.append(link);
  }
  const details = node('dl');
  function field(label, value) { details.append(node('dt',label),node('dd',value)); }
  const timestamp = order.creadoMs || order.creadoEn?.toMillis?.();
  field('Pedido',order.codigoRetiro || order.id || 'Sin código');
  if (timestamp) field('Fecha',date.format(timestamp));
  field('Canal',order.canal === 'local' ? 'En el local' : order.canal === 'web' || order.backendVersion === 'pickup-v1' ? 'Tienda web' : 'Sin registrar');
  field('Comercio',order.sucursal || 'Club del Anfitrión · Córdoba 1309, Bell Ville');
  field('Entrega', order.tipoEntrega === 'retiro' ? 'Retiro en el local' : order.tipoEntrega || order.envio?.tipo || 'Sin registrar');
  field('Medio de pago',payments[order.metodoPago] || order.metodoPago || 'Sin registrar');
  field('Estado del pago',order.pagoEstado === 'pagado' ? 'Recibido' : order.pagoEstado === 'pendiente' ? 'Pendiente' : 'Sin registrar');
  field('Total',amount(order.total));
  if (order.codigoSeguimiento) field('Seguimiento',order.codigoSeguimiento);
  info.append(node('h3','Detalle de la operación'),details);
  columns.append(items,info);
  dialog.append(header,columns);
  const previous = document.activeElement;
  document.body.append(dialog);
  dialog.addEventListener('close',()=>{dialog.remove();previous?.focus?.();},{once:true});
  dialog.showModal();
  close.focus();
}
