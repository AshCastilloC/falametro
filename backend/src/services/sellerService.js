const { createOrgCrud } = require('./crudFactory');

module.exports = createOrgCrud('sellers', { label: 'Vendedor' });
