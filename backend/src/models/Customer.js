/** Modelo: customers (registro desde la tienda) */
const { defineModel } = require('./defineModel');

module.exports = defineModel('cliente', {
  first_name: { type: 'string', required: true, max: 80 },
  last_name: { type: 'string', required: true, max: 80 },
  document_number: { type: 'string', required: true, pattern: /^\d{8}$/, patternMessage: 'el DNI debe tener 8 dígitos' },
  phone: { type: 'string', max: 15, pattern: /^\+?\d{6,14}$/, patternMessage: 'solo números, puede empezar con +' },
  email: { type: 'email', required: true, max: 100 },
  // No es columna: el servicio la convierte en password_hash con bcrypt
  password: { type: 'string', required: true, min: 8, max: 72 },
});

