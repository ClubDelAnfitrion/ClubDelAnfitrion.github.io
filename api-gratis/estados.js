const { FieldValue } = require('firebase-admin/firestore');
const timestamp = () => FieldValue.serverTimestamp();
const evento = (p, accion) => ({
  estado_pago: p.estado_pago,
  estado_logistico: p.estado_logistico,
  accion,
  at: Date.now(),
});
function transition(order, changes, action) {
  const next = { ...order, ...changes };
  return {
    ...changes,
    actualizadoEn: timestamp(),
    historial_estados: [...order.historial_estados, evento(next, action)],
  };
}
function promoPrice(product, item, rules, online, now) {
  const norm = (s) =>
    String(s || '')
      .trim()
      .toLowerCase();
  const best = rules
    .filter(
      (p) =>
        p &&
        ['product', 'category'].includes(p.kind) &&
        Number.isInteger(p.percent) &&
        p.percent > 0 &&
        p.percent < 100 &&
        !p.paused &&
        p.start <= now &&
        now < p.end &&
        (p.kind === 'product' ? p.target === item.id : norm(p.target) === norm(product.categoria)),
    )
    .sort((a, b) => Number(b.kind === 'product') - Number(a.kind === 'product') || b.percent - a.percent)[0];
  const base = Math.round(Number(product.precio) * 100);
  if (!best || !(base > 0)) return item;
  const sale = Math.max(1, Math.round((base * (100 - best.percent)) / 100)) / 100;
  return { ...item, precio: online ? sale : Math.min(item.precio, sale) };
}
const response = (p) => ({
  ok: true,
  items: p.items?.map(({ id, qty }) => ({ id, qty })),
  codigo: p.codigoRetiro,
  numero: p.numero,
  total: p.total,
  estado_pago: p.estado_pago,
  estado: p.estado,
  reserva_expira_at: p.reserva_expira_at?.toMillis?.() ?? null,
});
module.exports = { evento, transition, promoPrice, response };
