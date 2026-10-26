/**
 * Perfil y direcciones del cliente que inició sesión (+ listado para el panel).
 */
const customerService = require('../services/customerService');
const { Address } = require('../models');

// GET /api/orgs/:slug/me
async function me(req, res) {
  res.json(await customerService.getProfile(req.organization.id, req.auth.id));
}

// GET /api/orgs/:slug/me/addresses
async function myAddresses(req, res) {
  res.json(await customerService.listAddresses(req.auth.id));
}

// POST /api/orgs/:slug/me/addresses
async function addMyAddress(req, res) {
  const data = Address.validate(req.body);
  res.status(201).json(await customerService.addAddress(req.auth.id, data, req.auth));
}

// GET /api/orgs/:slug/admin/customers
async function adminList(req, res) {
  res.json(await customerService.listByOrganization(req.organization.id));
}

module.exports = { me, myAddresses, addMyAddress, adminList };
