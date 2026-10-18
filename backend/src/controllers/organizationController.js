/**
 * Organizaciones (tiendas).
 */
const organizationService = require('../services/organizationService');
const { Organization } = require('../models');

// GET /api/organizations
async function list(req, res) {
  res.json(await organizationService.listActive());
}

// GET /api/orgs/:slug
async function getCurrent(req, res) {
  res.json(req.organization);
}

// POST /api/organizations   (requiere rol ADMIN)
async function create(req, res) {
  const data = Organization.validate(req.body);
  res.status(201).json(await organizationService.create(data, req.auth));
}

module.exports = { list, getCurrent, create };
