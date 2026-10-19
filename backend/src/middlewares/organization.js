/**
 * Multi-organización: todas las rutas /api/orgs/:slug/... pasan por aquí.
 * Busca la organización por su slug (ej. "falametro") y la deja en
 * req.organization para que los controladores filtren sus datos.
 */
const organizationService = require('../services/organizationService');
const asyncHandler = require('../utils/asyncHandler');

const loadOrganization = asyncHandler(async (req, res, next) => {
  req.organization = await organizationService.getActiveBySlug(req.params.slug);
  next();
});

module.exports = { loadOrganization };
