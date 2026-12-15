const { createHash } = require('node:crypto');
const { FieldValue, FieldPath, getFirestore } = require('firebase-admin/firestore');
const { HttpsError, validIdentity } = require('./operaciones');
const db = getFirestore();
const time = () => FieldValue.serverTimestamp();
const methods = ['efectivo', 'transferencia', 'debito', 'credito', 'qr', 'otro'];
const address = 'Córdoba 1309, Bell Ville';
const active = ['pendiente_confirmacion', 'confirmado', 'preparando', 'listo_retiro'];

function session(request, admin = false) {
  const { token, uid } = request.auth || {};
  if (!uid || token?.email_verified !== true ||
      (token.cda_email_otp !== true && token.firebase?.sign_in_provider !== 'google.com')) {
    throw new HttpsError('unauthenticated', 'Iniciá sesión y verificá tu correo para continuar.');
  }
  if (admin && token.admin !== true && token.email !== 'clubdelanfitrion@gmail.com') {
    throw new HttpsError('permission-denied', 'Esta operación está reservada al equipo del Club.');
  }
  return uid;
}

function text(value, limit = 160) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function documentId(value) {
  if (typeof value !== 'string' || !value || value.length > 250 || /[\/\\\x00-\x1f]/.test(value) || value === '.' || value === '..') {
    throw new HttpsError('invalid-argument', 'Identificador inválido.');
  }
  return value;
}

function dniOf(value) {
  const dni = text(value).replace(/\D/g, '');
  if (!validIdentity(dni)) throw new HttpsError('invalid-argument', 'Ingresá un DNI o CUIT válido.');
  return dni;
}

function quantities(values) {
  if (!Array.isArray(values) || !values.length || values.length > 50) {
    throw new HttpsError('invalid-argument', 'El pedido debe tener entre 1 y 50 productos diferentes.');
  }
  const result = new Map();
  for (const item of values) {
    const id = documentId(item?.id);
    const qty = item?.qty;
    const total = (result.get(id) || 0) + qty;
    if (!Number.isInteger(qty) || qty < 1 || total > 99) {
      throw new HttpsError('invalid-argument', 'Revisá la cantidad de cada producto.');
    }
    result.set(id, total);
  }
  return result;
}

function stock(product) {
  const quantity = product.stock;
  return quantity === undefined || quantity === null || quantity === '' ? null : Number(quantity);
}

function snapshotItem(snapshot, qty, preferList) {
  const product = snapshot.data();
  if (!product || !text(product.titulo) || product.oculto === true || product.oculta === true ||
      product.archivado === true || product.disponible === false || product.disponible === 'false' ||
      (stock(product) !== null && (!Number.isFinite(stock(product)) || stock(product) < qty))) {
    throw new HttpsError('failed-precondition', `Revisá la disponibilidad de ${text(product?.titulo) || 'un producto'}.`);
  }
  const prices = (preferList ? [product.precio, product.precioTransferencia] : [product.precioTransferencia, product.precio]).map(Number);
  const price = prices.find(p => Number.isFinite(p) && p > 0 && p <= 1e8);
  if (!price) throw new HttpsError('failed-precondition', 'Un producto todavía no tiene precio publicado.');
  const image = (Array.isArray(product.imagenes) ? product.imagenes.find(u => /^https:\/\//.test(u)) : '') || product.imagenUrl;
  return { id: snapshot.id, titulo: text(product.titulo, 250), imagen: /^https:\/\//.test(image) ? image : '', qty, precio: Math.round(price * 100) / 100 };
}

function couponDates(value, end) {
  if (value == null || value === '') return end ? Infinity : -Infinity;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return Date.parse(value + (end ? 'T23:59:59.999-03:00' : 'T00:00:00-03:00'));
  }
  return Date.parse(value);
}

function couponDiscount(coupon, cents) {
  const value = Number(coupon?.valor);
  const now = Date.now();
  if (!coupon || (coupon.activo !== true && coupon.activo !== 'true') ||
      !(couponDates(coupon.fechaInicio ?? coupon.inicio, false) <= now &&
        now < couponDates(coupon.fechaVencimiento ?? coupon.vence, true)) ||
      (Number(coupon.maxUsos) > 0 && Number(coupon.usos || 0) >= Number(coupon.maxUsos)) ||
      !Number.isFinite(value) || value <= 0 || !['fijo', 'porcentaje'].includes(coupon.tipo) ||
      (coupon.tipo === 'porcentaje' && value > 100)) {
    throw new HttpsError('failed-precondition', 'El cupón ya no está disponible. Revisá el carrito.');
  }
  return Math.min(cents, Math.round(coupon.tipo === 'fijo' ? value * 100 : Math.round(cents * value / 10000) * 100));
}

function takeStock(tx, snapshots, items) {
  const catalog = new Map(snapshots.map(s => [s.id, s]));
  for (const item of items) {
    const snapshot = catalog.get(item.id);
    const p = snapshot?.data();
    if (!p || p.oculto === true || p.oculta === true || p.archivado === true ||
        p.disponible === false || p.disponible === 'false' ||
        (stock(p) !== null && (!Number.isFinite(stock(p)) || stock(p) < item.qty))) {
      throw new HttpsError('failed-precondition', `Revisá el stock de ${item.titulo}.`);
    }
    if (stock(p) !== null) tx.update(snapshot.ref, {stock: stock(p) - item.qty});
  }
}

function recordPoints(tx, profile, settings, orderRef, amount) {
  const config = settings.data() || {};
  const pesos = Number(config.pesosPorUnidad || 1000);
  const units = Number(config.puntosPorUnidad || 10);
  const points = Math.floor(amount / (pesos > 0 ? pesos : 1000)) * (units > 0 ? units : 10);
  if (!profile?.exists || !Number.isFinite(points) || points <= 0) return 0;
  tx.update(profile.ref, {
    puntos: FieldValue.increment(points),
    puntosAcumulados: Number(profile.get('puntosAcumulados') ?? profile.get('puntos') ?? 0) + points,
    actualizadoEn: time(),
  });
  tx.set(db.collection('movimientos_puntos').doc('pedido_' + orderRef.id), {
    uid: profile.id, tipo: 'compra', puntos: points, pedidoId: orderRef.id, creadoEn: time(),
  });
  return points;
}

async function register(request, inStore) {
  const operator = session(request, inStore);
  const { dni, clientRequestId, items, cuponCodigo, metodoPago } = request.data || {};
  const document = dniOf(dni);
  const requested = quantities(items);
  if (!/^[a-z0-9-]{16,100}$/i.test(clientRequestId || '')) throw new HttpsError('invalid-argument', 'Solicitud de pedido inválida.');
  if (inStore && !methods.includes(metodoPago)) throw new HttpsError('invalid-argument', 'Elegí el medio de pago.');
  const couponCode = inStore ? '' : text(cuponCodigo, 40).toUpperCase();
  if (couponCode && !/^[A-Z0-9_-]{2,40}$/.test(couponCode)) throw new HttpsError('invalid-argument', 'Cupón inválido.');
  const hash = createHash('sha256').update(JSON.stringify([operator, inStore, clientRequestId])).digest('hex');
  const order = db.collection('pedidos').doc('cda_' + hash.slice(0, 32));
  const code = 'CDA-' + hash.slice(0, 10).toUpperCase();
  const publicOrder = db.collection('seguimiento').doc(code);
  const productRefs = [...requested.keys()].map(id => db.collection('productos').doc(id));
  const couponRef = couponCode ? db.collection('cupones').doc(couponCode) : null;
  const throttle = db.collection('cda_pedidos_limites').doc(operator);
  return db.runTransaction(async tx => {
    const existing = await tx.get(order);
    if (existing.exists) return { ok: true, codigo: code, total: existing.get('total') };
    const lookup = inStore ? await tx.get(db.collection('usuarios_lookup').doc('dni_' + document)) : null;
    const uid = inStore ? lookup.get('uid') : operator;
    if (typeof uid !== 'string' || !uid) throw new HttpsError('not-found', 'Ese DNI no tiene una cuenta del Club asociada.');
    const profile = await tx.get(db.collection('usuarios').doc(uid));
    if (!profile.exists || String(profile.get('dni') || '').replace(/\D/g, '') !== document) {
      throw new HttpsError('failed-precondition', inStore ? 'Revisá el DNI del socio.' : 'Ingresá el DNI que figura en Mis datos del Club.');
    }
    const catalog = await tx.getAll(...productRefs);
    const coupon = couponRef ? await tx.get(couponRef) : null;
    const pointsConfig = inStore ? await tx.get(db.collection('settings').doc('puntos')) : null;
    const previous = !inStore ? await tx.get(throttle) : null;
    const attempts = (previous?.get('envios') || []).filter(t => t > Date.now() - 3600000);
    if (attempts.length >= 8) throw new HttpsError('resource-exhausted', 'Alcanzaste el límite de pedidos por hora.');
    if ((await tx.get(publicOrder)).exists) throw new HttpsError('already-exists', 'No se pudo asignar un código de pedido.');
    const details = catalog.map(item => snapshotItem(item, requested.get(item.id), inStore && ['debito','credito'].includes(metodoPago)));
    const subtotal = details.reduce((sum, item) => sum + Math.round(item.precio * 100) * item.qty, 0);
    const discount = coupon ? couponDiscount(coupon.data(), subtotal) : 0;
    const total = (subtotal - discount) / 100;
    let points = 0;
    if (inStore) {
      takeStock(tx, catalog, details);
      points = recordPoints(tx, profile, pointsConfig, order, total);
    } else tx.set(throttle, {envios: [...attempts, Date.now()]});
    if (couponRef) tx.update(couponRef, {usos: FieldValue.increment(1)});
    const estado = inStore ? 'entregado' : 'pendiente_confirmacion';
    tx.create(order, {
      codigoRetiro:code, uid, dni:document, items:details, total, subtotal:subtotal/100, descuento:discount/100,
      ...(couponRef && {cuponCodigo:couponCode, cuponReservado:true}),
      cliente:{nombre:text([profile.get('nombre'),profile.get('apellido')].filter(Boolean).join(' ')),telefono:text(profile.get('telefono'),30)},
      tipoEntrega:'retiro', sucursal:address, canal:inStore?'local':'web',
      metodoPago:inStore?metodoPago:'local', pagoEstado:inStore?'pagado':'pendiente',
      estado, backendVersion:'pickup-v1', cdaPedidoVersion:1, stockReservado:inStore,
      puntosAcreditados:points, creadoEn:time(), actualizadoEn:time(),
      ...(inStore && {pagoConfirmadoPor:operator, pagoConfirmadoEn:time()}),
    });
    tx.create(publicOrder, {estado,tipoEntrega:'retiro',actualizadoEn:time()});
    return {ok:true,codigo:code,total};
  });
}

const transitions = {
  confirmar: { from:['pendiente_confirmacion'], to:'confirmado' },
  preparar: { from:['confirmado'], to:'preparando' },
  listo: { from:['confirmado','preparando'], to:'listo_retiro' },
  entregar: { from:['listo_retiro'], to:'entregado' },
  cancelar: { from:active, to:'cancelado' },
  pagar: { from:active.slice(1) },
};

async function cancellationChanges(tx, order, motivo) {
  const restore = order.cdaPedidoVersion === 1 && order.stockReservado;
  const snapshots = restore ? await tx.getAll(...order.items.map(i => db.collection('productos').doc(i.id))) : [];
  const coupon = order.cuponReservado ? await tx.get(db.collection('cupones').doc(order.cuponCodigo)) : null;
  for (const snap of snapshots) {
    if (snap.exists && Number.isFinite(stock(snap.data()))) {
      const item = order.items.find(i=>i.id === snap.id);
      tx.update(snap.ref,{stock:FieldValue.increment(item.qty)});
    }
  }
  if (coupon?.exists && Number(coupon.get('usos')) > 0) tx.update(coupon.ref,{usos:FieldValue.increment(-1)});
  return {motivoCancelacion:text(motivo),cancelacionSolicitada:false,stockReservado:false,cuponReservado:false};
}

function updatePublicStatus(tx, order, estado) {
  if (estado && order.codigoRetiro) {
    tx.set(db.collection('seguimiento').doc(order.codigoRetiro),{estado,actualizadoEn:time()},{merge:true});
  }
}

async function manage(request) {
  const operator = session(request, true);
  const { id, action, metodoPago, motivo } = request.data || {};
  const transition = Object.hasOwn(transitions, action) && transitions[action];
  if (!transition) throw new HttpsError('invalid-argument', 'Acción inválida.');
  if (action === 'pagar' && !methods.includes(metodoPago)) throw new HttpsError('invalid-argument', 'Elegí el medio de pago.');
  if (action === 'cancelar' && text(motivo).length < 5) throw new HttpsError('invalid-argument', 'Ingresá el motivo.');
  const ref = db.collection('pedidos').doc(documentId(id));
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref), order = snap.data();
    if (!order || order.backendVersion !== 'pickup-v1') throw new HttpsError('not-found', 'Pedido no encontrado.');
    if (action === 'pagar' && order.pagoEstado === 'pagado') return {ok:true};
    if (!transition.from.includes(order.estado) ||
        (action === 'entregar' && order.pagoEstado !== 'pagado') ||
        (action === 'cancelar' && order.pagoEstado === 'pagado')) {
      throw new HttpsError('failed-precondition', 'La acción no está disponible para este estado.');
    }
    const changes = {actualizadoEn:time()};
    if (transition.to) changes.estado = transition.to;
    if (action === 'confirmar' && order.cdaPedidoVersion === 1 && !order.stockReservado) {
      const snapshots = await tx.getAll(...order.items.map(i => db.collection('productos').doc(i.id)));
      takeStock(tx, snapshots, order.items);
      changes.stockReservado = true;
    }
    if (action === 'pagar') {
      const profile = order.uid ? await tx.get(db.collection('usuarios').doc(order.uid)) : null;
      const settings = await tx.get(db.collection('settings').doc('puntos'));
      const movement = await tx.get(db.collection('movimientos_puntos').doc('pedido_' + ref.id));
      const points = order.puntosAcreditados || (movement.exists ? movement.get('puntos') : recordPoints(tx,profile,settings,ref,order.total));
      Object.assign(changes,{pagoEstado:'pagado',metodoPago,pagoConfirmadoEn:time(),pagoConfirmadoPor:operator,puntosAcreditados:points});
    }
    if (action === 'cancelar') {
      Object.assign(changes,await cancellationChanges(tx, order, motivo));
    }
    tx.update(ref,changes);
    updatePublicStatus(tx, order, changes.estado);
    tx.set(db.collection('auditoria_admin').doc(),{pedidoId:id,operador:operator,accion:action,creadoEn:time()});
    return {ok:true};
  });
}

async function list(request) {
  const uid = session(request);
  const dni = dniOf(request.data?.dni);
  const profile = await db.collection('usuarios').doc(uid).get();
  if (!profile.exists || String(profile.get('dni') || '').replace(/\D/g, '') !== dni) {
    throw new HttpsError('failed-precondition', 'El DNI tiene que coincidir con el de Mis datos de tu cuenta.');
  }
  let query = db.collection('pedidos').where('uid','==',uid).orderBy('creadoEn','desc').orderBy(FieldPath.documentId(),'desc');
  if (request.data?.cursor) {
    const previous = await db.collection('pedidos').doc(documentId(request.data.cursor)).get();
    if (previous.get('uid') !== uid) throw new HttpsError('not-found', 'Página no disponible.');
    query = query.startAfter(previous);
  }
  const snapshot = await query.limit(41).get();
  const docs = snapshot.docs.slice(0,40);
  return {
    next: snapshot.size > 40 ? docs.at(-1).id : null,
    orders: docs.map(snap => {
      const p = snap.data();
      return {
        id:snap.id, codigoRetiro:p.codigoRetiro, estado:p.estado, canal:p.canal, sucursal:p.sucursal,
        total:p.total, subtotal:p.subtotal, descuento:p.descuento, metodoPago:p.metodoPago,
        pagoEstado:p.pagoEstado, tipoEntrega:p.tipoEntrega || p.envio?.tipo,
        codigoSeguimiento:p.codigoSeguimiento, transporte:p.transporte || p.envio?.transportista,
        creadoMs:p.creadoEn?.toMillis?.() || null,
        items:(Array.isArray(p.items)?p.items:[]).map(i=>({id:i.id || i.productoId || i.productId,titulo:i.titulo || i.nombre,qty:i.qty || i.cantidad,precio:i.precio ?? i.unitario,imagen:i.imagen || i.imagenUrl})),
      };
    }),
  };
}

async function cancelRequest(request) {
  const uid = session(request);
  const ref = db.collection('pedidos').doc(documentId(request.data?.id));
  const reason = text(request.data?.motivo);
  if (reason.length < 5) throw new HttpsError('invalid-argument', 'Indicá el motivo de la cancelación.');
  return db.runTransaction(async tx => {
    const order = (await tx.get(ref)).data();
    if (!order || order.uid !== uid) throw new HttpsError('not-found', 'Pedido no encontrado.');
    if (order.estado === 'cancelado') return {ok:true,cancelado:true};
    if (!['pendiente_confirmacion','confirmado','preparando','pendiente_pago','esperando_transferencia','pago_confirmado'].includes(order.estado)) {
      throw new HttpsError('failed-precondition', 'Este pedido ya no se puede cancelar desde el Club.');
    }
    if (order.backendVersion === 'pickup-v1' && order.canal === 'web' && order.pagoEstado === 'pendiente') {
      const changes = await cancellationChanges(tx, order, reason);
      tx.update(ref,{...changes,estado:'cancelado',canceladoEn:time(),actualizadoEn:time()});
      updatePublicStatus(tx, order, 'cancelado');
      tx.set(db.collection('auditoria_admin').doc(),{pedidoId:ref.id,operador:uid,accion:'cancelar_cliente',creadoEn:time()});
      return {ok:true,cancelado:true};
    }
    if (order.cancelacionSolicitada) return {ok:true,cancelado:false};
    tx.update(ref,{cancelacionSolicitada:true,motivoCancelacion:reason,revisionCancelacion:'pendiente',actualizadoEn:time()});
    return {ok:true,cancelado:false};
  });
}

module.exports = { session, documentId, createPickupOrder: request => register(request,false), cdaRegisterStoreSale: request => register(request,true), managePickupOrder:manage, cdaOrderHistory:list, requestPickupCancellation:cancelRequest };
