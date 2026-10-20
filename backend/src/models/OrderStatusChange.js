/** Modelo: cambio de estado de un pedido (genera una fila en order_tracking) */
const { defineModel } = require('./defineModel');

module.exports = defineModel('cambio de estado', {
  code: { type: 'enum', required: true, values: ['PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'] },
  notes: { type: 'string', max: 255 },
});
