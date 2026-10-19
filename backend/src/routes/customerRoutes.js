/**
 * Zona del cliente que inició sesión.
 * Montado en /api/orgs/:slug/me  (requiere token de cliente de ESA organización).
 */
const express = require('express');
const h = require('../utils/asyncHandler');
const customers = require('../controllers/customerController');

const router = express.Router({ mergeParams: true });

router.get('/', h(customers.me));
router.get('/addresses', h(customers.myAddresses));
router.post('/addresses', h(customers.addMyAddress));

module.exports = router;
