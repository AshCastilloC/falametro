/** Modelo: payments (lo que envía el cliente al pagar; el monto lo pone el servidor) */
const { defineModel } = require('./defineModel');

module.exports = defineModel('pago', {
  method: { type: 'enum', required: true, values: ['CARD', 'YAPE', 'PLIN', 'TRANSFER'] },
  simulate_reject: { type: 'boolean' },
});
