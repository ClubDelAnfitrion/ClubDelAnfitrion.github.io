exports.handler = async (event) => {
  require('../init')();
  return require('../mercadopago').webhook(event);
};
