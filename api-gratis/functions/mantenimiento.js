exports.handler = async () => {
  require('../init')();
  const db = require('firebase-admin/firestore').getFirestore();
  const orders = db.collection('pedidos');
  const { expire } = require('../pedidos');
  const { reconcile } = require('../mercadopago');
  const { notify } = require('../correo');
  const run = async (query, work) => {
    const batch = await query.get();
    for (const doc of batch.docs) {
      try {
        await work(doc);
      } catch {
        console.warn('Revisión pendiente', doc.id);
      }
    }
  };
  await Promise.all([
    run(orders.where('reserva_expira_at', '<=', new Date()).limit(80), (d) => expire(d.ref)),
    run(orders.where('correo_pendiente', '==', true).limit(5), (d) => notify(d.ref, 'compra', 'sistema')),
    run(db.collection('cda_intentos').orderBy('revision').limit(5), async (d) => {
      await d.ref.update({ revision: Date.now() });
      await reconcile(orders.doc(d.get('order')));
    }),
  ]);
  return { statusCode: 200, body: '' };
};
