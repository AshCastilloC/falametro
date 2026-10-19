/**
 * Todos los modelos en un solo lugar:
 *   const { Product } = require('../models');
 */
module.exports = {
  Organization: require('./Organization'),
  Category: require('./Category'),
  Seller: require('./Seller'),
  Product: require('./Product'),
  Customer: require('./Customer'),
  Address: require('./Address'),
  Payment: require('./Payment'),
  OrderStatusChange: require('./OrderStatusChange'),
};
