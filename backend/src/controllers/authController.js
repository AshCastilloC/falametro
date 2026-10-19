/**
 * Login de usuarios del panel y registro/login de clientes.
 */
const authService = require('../services/authService');
const { Customer } = require('../models');
const { requireFields } = require('../utils/validate');

// POST /api/auth/login
async function adminLogin(req, res) {
  requireFields(req.body, ['email', 'password']);
  res.json(await authService.loginAdmin(req.body.email, req.body.password));
}

// POST /api/orgs/:slug/customers/register
async function customerRegister(req, res) {
  const data = Customer.validate(req.body); // DNI de 8 dígitos, correo válido, contraseña >= 8...
  res.status(201).json(await authService.registerCustomer(req.organization.id, data));
}

// POST /api/orgs/:slug/customers/login
async function customerLogin(req, res) {
  requireFields(req.body, ['email', 'password']);
  res.json(await authService.loginCustomer(req.organization.id, req.body.email, req.body.password));
}

module.exports = { adminLogin, customerRegister, customerLogin };
