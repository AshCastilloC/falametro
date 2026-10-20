/**
 * Panel de administración de una organización.
 * Montado en /api/orgs/:slug/admin  (requiere token de usuario de ESA organización).
 * Cada ruta indica qué roles (tabla roles) pueden usarla.
 */
const express = require('express');
const h = require('../utils/asyncHandler');
const { authorize, ROLES } = require('../middlewares/auth');
const catalog = require('../controllers/catalogController');
const customers = require('../controllers/customerController');
const orders = require('../controllers/orderController');

const router = express.Router({ mergeParams: true });

const { ADMIN, CATALOG_MANAGER, ORDER_MANAGER, CUSTOMER_SUPPORT, AUDITOR } = ROLES;
const ALL_ROLES = Object.values(ROLES);

/**
 * Registra las 5 rutas CRUD de un recurso: GET, GET :id, POST, PUT :id, DELETE :id.
 * Leer: todos los roles. Crear/editar/borrar: solo los roles indicados.
 */
function crudRoutes(path, controller, writeRoles) {
  router.get(path, authorize(...ALL_ROLES), h(controller.list));
  router.get(`${path}/:id`, authorize(...ALL_ROLES), h(controller.getById));
  router.post(path, authorize(...writeRoles), h(controller.create));
  router.put(`${path}/:id`, authorize(...writeRoles), h(controller.update));
  router.delete(`${path}/:id`, authorize(...writeRoles), h(controller.remove));
}

// Catálogo
crudRoutes('/categories', catalog.categories, [ADMIN, CATALOG_MANAGER]);
crudRoutes('/sellers', catalog.sellers, [ADMIN, CATALOG_MANAGER]);
crudRoutes('/products', catalog.products, [ADMIN, CATALOG_MANAGER]);

// Clientes (solo lectura)
router.get('/customers', authorize(ADMIN, ORDER_MANAGER, CUSTOMER_SUPPORT, AUDITOR), h(customers.adminList));

// Pedidos
const ORDER_READERS = [ADMIN, ORDER_MANAGER, CUSTOMER_SUPPORT, AUDITOR];
router.get('/orders', authorize(...ORDER_READERS), h(orders.adminList));
router.get('/orders/:id', authorize(...ORDER_READERS), h(orders.adminDetail));
router.post('/orders/:id/status', authorize(ADMIN, ORDER_MANAGER), h(orders.changeStatus));

module.exports = router;
