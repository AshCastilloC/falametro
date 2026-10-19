/**
 * Panel de administración de una organización.
 * Montado en /api/orgs/:slug/admin  (requiere token de usuario de ESA organización).
 * Cada ruta indica qué roles (tabla roles) pueden usarla.
 */
const express = require('express');
const h = require('../utils/asyncHandler');
const { authorize, ROLES } = require('../middlewares/auth');
const catalog = require('../controllers/catalogController');

const router = express.Router({ mergeParams: true });

const { ADMIN, CATALOG_MANAGER } = ROLES;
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

module.exports = router;
