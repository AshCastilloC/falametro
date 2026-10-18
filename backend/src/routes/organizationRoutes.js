/**
 * Todo lo que pertenece a UNA organización: /api/orgs/:slug/...
 *   - Público: info de la tienda, registro y login de clientes
 */
const express = require('express');
const h = require('../utils/asyncHandler');
const organizations = require('../controllers/organizationController');
const auth = require('../controllers/authController');

const router = express.Router({ mergeParams: true });

// Público
router.get('/', h(organizations.getCurrent));
router.post('/customers/register', h(auth.customerRegister));
router.post('/customers/login', h(auth.customerLogin));

module.exports = router;
