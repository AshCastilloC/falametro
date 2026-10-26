/** Modelo: organizations */
const { defineModel } = require('./defineModel');

module.exports = defineModel('organización', {
  name: { type: 'string', required: true, max: 150 },
  ruc: { type: 'string', required: true, pattern: /^\d{11}$/, patternMessage: 'debe tener 11 dígitos' },
  slug: {
    type: 'string',
    required: true,
    max: 60,
    pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/,
    patternMessage: 'solo minúsculas, números y guiones (ej. mi-tienda)',
  },
  email: { type: 'email', required: true, max: 100 },
  phone: { type: 'string', max: 15 },
  logo_url: { type: 'string', max: 255 },
});
