/** Modelo: categories */
const { defineModel } = require('./defineModel');

module.exports = defineModel('categoría', {
  name: { type: 'string', required: true, max: 80 },
  description: { type: 'string', max: 255 },
  // 1 = activo, 0 = inactivo. Permite reactivar desde el panel (DELETE solo desactiva)
  status: { type: 'enum', values: [0, 1] },
});
