// Misma verificación de identidad, CORS y límites del servicio de cuentas.
const { handler } = require('./cuentas');
exports.handler = (event) => handler({ ...event, queryStringParameters: { op: 'processPayment' } });
