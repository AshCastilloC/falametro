/**
 * Productos del catálogo. Usa el CRUD genérico y le agrega filtros
 * para la tienda: por categoría y búsqueda por nombre.
 * La base de datos rechaza (FK compuesta) una categoría o vendedor de
 * otra organización; ese error llega aquí como 400.
 */
const { createOrgCrud } = require('./crudFactory');

const crud = createOrgCrud('products', { label: 'Producto' });

async function search(organizationId, { categoryId, text } = {}) {
  return crud.list(organizationId, {
    filters: (query) => {
      let q = query;
      if (categoryId) q = q.eq('category_id', categoryId);
      if (text) q = q.ilike('name', `%${text}%`);
      return q;
    },
  });
}

module.exports = { ...crud, search };
