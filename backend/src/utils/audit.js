/**
 * Campos de auditoría (created_id / modified_id).
 * Solo apuntan a users (administradores). Cuando quien actúa es un cliente
 * (registro, pedido, pago desde la tienda) se guardan en NULL.
 */
function auditCreate(auth) {
  const userId = auth && auth.role === 'admin' ? auth.id : null;
  return { created_id: userId, modified_id: userId };
}

function auditUpdate(auth) {
  return { modified_id: auth && auth.role === 'admin' ? auth.id : null };
}

module.exports = { auditCreate, auditUpdate };
