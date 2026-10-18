/** Modelo: products */
const { defineModel } = require('./defineModel');

module.exports = defineModel('producto', {
  category_id: { type: 'int', required: true, min: 1 },
  seller_id: { type: 'int', required: true, min: 1 },
  name: { type: 'string', required: true, max: 150 },
  brand: { type: 'string', required: true, max: 80 },
  price: { type: 'decimal', required: true, min: 0 },
  stock: { type: 'int', min: 0 },
  description: { type: 'string' },
  image_url: { type: 'string', max: 255 },
});
