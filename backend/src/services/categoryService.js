const { createOrgCrud } = require('./crudFactory');

module.exports = createOrgCrud('categories', { label: 'Categoría' });
