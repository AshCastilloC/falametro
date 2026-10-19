/** Modelo: sellers */
const { defineModel } = require('./defineModel');

module.exports = defineModel('vendedor', {
  business_name: { type: 'string', required: true, max: 150 },
  ruc: { type: 'string', required: true, pattern: /^\d{11}$/, patternMessage: 'debe tener 11 dígitos' },
  email: { type: 'email', required: true, max: 100 },
  phone: { type: 'string', max: 15 },
});
