/** Modelo: addresses */
const { defineModel } = require('./defineModel');

module.exports = defineModel('dirección', {
  label: { type: 'string', required: true, max: 50 },
  street: { type: 'string', required: true, max: 200 },
  district: { type: 'string', required: true, max: 80 },
  city: { type: 'string', required: true, max: 80 },
  reference: { type: 'string', max: 255 },
  is_default: { type: 'boolean' },
});
