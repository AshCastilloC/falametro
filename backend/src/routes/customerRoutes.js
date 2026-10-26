/**
 * Zona del cliente que inició sesión.
 * Montado en /api/orgs/:slug/me  (requiere token de cliente de ESA organización).
 */
const express = require('express');
const h = require('../utils/asyncHandler');
const customers = require('../controllers/customerController');
const orders = require('../controllers/orderController');

const router = express.Router({ mergeParams: true });

router.get('/', h(customers.me));
router.get('/addresses', h(customers.myAddresses));
router.post('/addresses', h(customers.addMyAddress));

router.get('/orders', h(orders.myOrders));
router.post('/orders', h(orders.create));
router.get('/orders/:id', h(orders.myOrder));
router.post('/orders/:id/payments', h(orders.pay));

module.exports = router;
