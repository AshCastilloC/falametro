/**
 * Catálogo: endpoints públicos de la tienda + CRUD del panel de administración.
 */
const categoryService = require('../services/categoryService');
const sellerService = require('../services/sellerService');
const productService = require('../services/productService');
const { Category, Seller, Product } = require('../models');
const { createCrudController } = require('./crudController');
const { toId } = require('../utils/validate');

// ---- Público (lo que ve cualquier visitante de la tienda) ----

// GET /api/orgs/:slug/categories
async function publicCategories(req, res) {
  res.json(await categoryService.list(req.organization.id));
}

// GET /api/orgs/:slug/products?category_id=1&search=laptop
async function publicProducts(req, res) {
  const categoryId = req.query.category_id ? toId(req.query.category_id, 'category_id') : undefined;
  res.json(await productService.search(req.organization.id, { categoryId, text: req.query.search }));
}

// GET /api/orgs/:slug/products/:id
async function publicProduct(req, res) {
  res.json(await productService.getById(req.organization.id, toId(req.params.id)));
}

// ---- Panel de administración (CRUD validado por cada modelo) ----

module.exports = {
  publicCategories,
  publicProducts,
  publicProduct,
  categories: createCrudController(categoryService, Category),
  sellers: createCrudController(sellerService, Seller),
  products: createCrudController(productService, Product),
};
