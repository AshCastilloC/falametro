/**
 * Autenticación con JWT (cabecera HTTP "Authorization: Bearer <token>").
 *
 *   authenticate('admin')    -> solo administradores (tabla users)
 *   authenticate('customer') -> solo clientes de la tienda (tabla customers)
 *
 * Además verifica que el token sea de la misma organización de la URL
 *
 * authorize(...roles) restringe una ruta según el rol del usuario del panel
 * (tabla roles), ej. authorize(ROLES.ADMIN, ROLES.CATALOG_MANAGER).
 */
const HttpError = require('../utils/HttpError');
const { verifyToken } = require('../utils/tokens');

function authenticate(role) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return next(new HttpError(401, 'Falta el token de acceso (Authorization: Bearer <token>)'));
    }

    let auth;
    try {
      auth = verifyToken(token);
    } catch (err) {
      return next(new HttpError(401, 'Token inválido o expirado'));
    }

    if (role && auth.role !== role) {
      return next(new HttpError(403, 'No tienes permiso para esta acción'));
    }
    if (req.organization && auth.organizationId !== req.organization.id) {
      return next(new HttpError(403, 'Tu cuenta no pertenece a esta organización'));
    }

    req.auth = auth; // { id, role, organizationId }
    next();
  };
}

// Códigos de la tabla roles
const ROLES = {
  ADMIN: 'ADMIN',
  CATALOG_MANAGER: 'CATALOG_MANAGER',
  ORDER_MANAGER: 'ORDER_MANAGER',
  CUSTOMER_SUPPORT: 'CUSTOMER_SUPPORT',
  AUDITOR: 'AUDITOR',
};

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.auth || !allowedRoles.includes(req.auth.roleCode)) {
      const role = (req.auth && req.auth.roleCode) || 'sin rol';
      return next(new HttpError(403, `Tu rol (${role}) no tiene permiso para esta acción`));
    }
    next();
  };
}

module.exports = { authenticate, authorize, ROLES };
