/**
 * Pedidos: lado del cliente (comprar, pagar, ver sus pedidos) y
 * lado del administrador (ver todos, cambiar estado).
 */
const orderService = require('../services/orderService');
const { Payment, OrderStatusChange } = require('../models');
const { requireFields, toId } = require('../utils/validate');

// ---- Cliente ----

// POST /api/orgs/:slug/me/orders   { address_id, items: [{ product_id, quantity }] }
async function create(req, res) {
  requireFields(req.body, ['address_id', 'items']);
  const order = await orderService.createOrder(req.organization.id, req.auth.id, {
    address_id: toId(req.body.address_id, 'address_id'),
    items: req.body.items,
  });
  res.status(201).json(order);
}

// GET /api/orgs/:slug/me/orders
async function myOrders(req, res) {
  res.json(await orderService.listForCustomer(req.auth.id));
}

// GET /api/orgs/:slug/me/orders/:id
async function myOrder(req, res) {
  res.json(await orderService.getDetail(req.organization.id, toId(req.params.id), req.auth.id));
}

// POST /api/orgs/:slug/me/orders/:id/payments   { method, simulate_reject? }
async function pay(req, res) {
  const data = Payment.validate(req.body);
  const result = await orderService.payOrder(req.organization.id, req.auth.id, toId(req.params.id), data);
  res.status(201).json(result);
}

// ---- Administrador ----

// GET /api/orgs/:slug/admin/orders
async function adminList(req, res) {
  res.json(await orderService.listForOrganization(req.organization.id));
}

// GET /api/orgs/:slug/admin/orders/:id
async function adminDetail(req, res) {
  res.json(await orderService.getDetail(req.organization.id, toId(req.params.id)));
}

// POST /api/orgs/:slug/admin/orders/:id/status   { code: "SHIPPED", notes? }
async function changeStatus(req, res) {
  const { code, notes } = OrderStatusChange.validate(req.body);
  const order = await orderService.changeStatus(req.organization.id, toId(req.params.id), code, notes, req.auth);
  res.json(order);
}

module.exports = { create, myOrders, myOrder, pay, adminList, adminDetail, changeStatus };
