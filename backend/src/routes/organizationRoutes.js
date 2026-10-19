/**
 * Todo lo que pertenece a UNA organización: /api/orgs/:slug/...
 *   - Público:  info de la tienda, categorías, productos, registro y login de clientes
 *   - /me:      cliente autenticado
 *   - /admin:   usuario del panel autenticado (permisos según su rol)
 */
const express = require('express');
const h = require('../utils/asyncHandler');
const { authenticate } = require('../middlewares/auth');
const organizations = require('../controllers/organizationController');
const catalog = require('../controllers/catalogController');
const auth = require('../controllers/authController');
const customerRoutes = require('./customerRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router({ mergeParams: true });

// Público
router.get('/', h(organizations.getCurrent));
router.get('/categories', h(catalog.publicCategories));
router.get('/products', h(catalog.publicProducts));
router.get('/products/:id', h(catalog.publicProduct));
router.post('/customers/register', h(auth.customerRegister));
router.post('/customers/login', h(auth.customerLogin));

// Privado
router.use('/me', authenticate('customer'), customerRoutes);
router.use('/admin', authenticate('admin'), adminRoutes);

module.exports = router;
