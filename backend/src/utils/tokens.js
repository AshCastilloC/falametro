/**
 * Firma y verificación de tokens JWT.
 * El token guarda quién es (id), qué es (admin o customer), su rol en el
 * panel (tabla roles) y a qué organización pertenece, para no consultarlo
 * en cada petición.
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env');

function signToken({ id, role, organizationId, roleCode }) {
  // roleCode solo existe para administradores (ADMIN, CATALOG_MANAGER, ...)
  return jwt.sign({ sub: id, role, org: organizationId, rc: roleCode }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

function verifyToken(token) {
  const payload = jwt.verify(token, env.jwtSecret);
  return { id: payload.sub, role: payload.role, organizationId: payload.org, roleCode: payload.rc };
}

module.exports = { signToken, verifyToken };
