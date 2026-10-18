/**
 * Mapa general de la API (todo bajo /api).
 */
const express = require('express');
const h = require('../utils/asyncHandler');
const { authenticate, authorize, ROLES } = require('../middlewares/auth');
const { loadOrganization } = require('../middlewares/organization');
const auth = require('../controllers/authController');
const organizations = require('../controllers/organizationController');
const organizationRoutes = require('./organizationRoutes');

const router = express.Router();

// Estado del servidor (útil para comprobar que la API responde)
router.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// Login de usuarios del panel (el token ya indica su organización y su rol)
router.post('/auth/login', h(auth.adminLogin));

// Organizaciones
router.get('/organizations', h(organizations.list));
router.post('/organizations', authenticate('admin'), authorize(ROLES.ADMIN), h(organizations.create));

// Rutas de una organización: primero se resuelve el :slug
router.use('/orgs/:slug', loadOrganization, organizationRoutes);

module.exports = router;
