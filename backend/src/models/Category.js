/** Modelo: categories */
const { defineModel } = require('./defineModel');

module.exports = defineModel('categoría', {
  name: { type: 'string', required: true, max: 80 },
  description: { type: 'string', max: 255 },
});

