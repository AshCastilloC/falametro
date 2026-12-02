/**
 * Pedidos: creación (checkout), consulta, cambio de estado y pago.
 *
 * Flujo de estados (tabla order_statuses):
 *   PENDING -> PAID -> SHIPPED -> DELIVERED
 *   PENDING / PAID -> CANCELLED
 * El estado actual de un pedido es su último registro en order_tracking.
 *
 * Reglas importantes:
 *  - Los precios SIEMPRE se toman de la base de datos, nunca del cliente
 *    (si no, alguien podría comprar una laptop a S/ 1).
 *  - Los montos se calculan en céntimos (enteros) para evitar errores de
 *    decimales como 0.1 + 0.2 = 0.30000000000000004.
 */
const supabase = require('../config/supabase');
const HttpError = require('../utils/HttpError');
const { unwrap } = require('../utils/db');
const { auditCreate } = require('../utils/audit');

// Transiciones de estado permitidas
const NEXT_STATUSES = {
  PENDING: ['PAID', 'CANCELLED'],
  PAID: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const PAYMENT_METHODS = ['CARD', 'YAPE', 'PLIN', 'TRANSFER'];

const toCents = (amount) => Math.round(Number(amount) * 100);
const fromCents = (cents) => cents / 100;

// ---------------------------------------------------------------------
// Estados
// ---------------------------------------------------------------------

async function getStatusByCode(code) {
  const status = unwrap(
    await supabase.from('order_statuses').select('id, code, name').eq('code', code).eq('status', 1).maybeSingle()
  );
  if (!status) throw new HttpError(400, `Estado de pedido inválido: ${code}`);
  return status;
}

async function addTracking(orderId, statusCode, notes, auth) {
  const status = await getStatusByCode(statusCode);
  return unwrap(
    await supabase
      .from('order_tracking')
      .insert({ order_id: orderId, order_status_id: status.id, notes, ...auditCreate(auth) })
      .select('*')
      .single()
  );
}

/** Historial de estados de un pedido (del más antiguo al más reciente). */
async function getTracking(orderId) {
  const rows = unwrap(
    await supabase
      .from('order_tracking')
      .select('id, order_status_id, changed_at, notes')
      .eq('order_id', orderId)
      .eq('status', 1)
      .order('changed_at')
      .order('id')
  );
  const statuses = unwrap(await supabase.from('order_statuses').select('id, code, name'));
  const byId = Object.fromEntries(statuses.map((s) => [s.id, s]));
  return rows.map((r) => ({ ...r, code: byId[r.order_status_id].code, name: byId[r.order_status_id].name }));
}

async function getCurrentStatusCode(orderId) {
  const tracking = await getTracking(orderId);
  return tracking.length > 0 ? tracking[tracking.length - 1].code : null;
}

// ---------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------

/**
 * Busca un pedido verificando que pertenezca a la organización
 * (a través de su cliente) y, si se indica, a un cliente específico.
 */
async function findOrder(organizationId, orderId, customerId) {
  const order = unwrap(await supabase.from('orders').select('*').eq('id', orderId).eq('status', 1).maybeSingle());
  if (!order || (customerId && order.customer_id !== customerId)) throw new HttpError(404, 'Pedido no encontrado');

  const customer = unwrap(
    await supabase.from('customers').select('organization_id').eq('id', order.customer_id).single()
  );
  if (customer.organization_id !== organizationId) throw new HttpError(404, 'Pedido no encontrado');
  return order;
}

/** Detalle completo: pedido + productos + pagos + historial de estados. */
async function getDetail(organizationId, orderId, customerId) {
  const order = await findOrder(organizationId, orderId, customerId);

  const items = unwrap(
    await supabase.from('order_items').select('id, product_id, quantity, unit_price').eq('order_id', orderId).order('id')
  );
  const productIds = items.map((i) => i.product_id);
  const products = productIds.length
    ? unwrap(await supabase.from('products').select('id, name, brand, image_url').in('id', productIds))
    : [];
  const productsById = Object.fromEntries(products.map((p) => [p.id, p]));

  const payments = unwrap(
    await supabase
      .from('payments')
      .select('id, method, amount, transaction_code, result, paid_at')
      .eq('order_id', orderId)
      .order('id')
  );
  const address = unwrap(await supabase.from('addresses').select('*').eq('id', order.address_id).single());
  const tracking = await getTracking(orderId);
  const currentStatus = tracking.length ? tracking[tracking.length - 1].code : null;

  return {
    ...order,
    current_status: currentStatus,
    // Pedido cancelado que ya estaba pagado: monto que se le devuelve al cliente
    refund: currentStatus === 'CANCELLED' ? getRefund(payments) : null,
    address,
    items: items.map((i) => ({
      ...i,
      product: productsById[i.product_id] || null,
      subtotal: fromCents(toCents(i.unit_price) * i.quantity),
    })),
    payments,
    tracking,
  };
}

async function withCurrentStatus(orders) {
  return Promise.all(orders.map(async (o) => ({ ...o, current_status: await getCurrentStatusCode(o.id) })));
}

async function listForCustomer(customerId) {
  const orders = unwrap(
    await supabase.from('orders').select('*').eq('customer_id', customerId).eq('status', 1).order('id', { ascending: false })
  );
  return withCurrentStatus(orders);
}

async function listForOrganization(organizationId) {
  // orders no tiene organization_id: la hereda de su cliente
  const customers = unwrap(await supabase.from('customers').select('id').eq('organization_id', organizationId));
  if (customers.length === 0) return [];
  const orders = unwrap(
    await supabase
      .from('orders')
      .select('*')
      .in('customer_id', customers.map((c) => c.id))
      .eq('status', 1)
      .order('id', { ascending: false })
  );
  return withCurrentStatus(orders);
}

// ---------------------------------------------------------------------
// Checkout: crear pedido
// ---------------------------------------------------------------------

/** Valida y agrupa los ítems: [{product_id, quantity}] (suma cantidades repetidas). */
function normalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpError(400, 'El pedido debe tener al menos un producto (items)');
  }
  const grouped = new Map();
  for (const item of items) {
    const productId = Number(item.product_id);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(productId) || productId <= 0) throw new HttpError(400, 'product_id inválido');
    if (!Number.isInteger(quantity) || quantity <= 0) throw new HttpError(400, 'quantity debe ser un entero mayor a 0');
    grouped.set(productId, (grouped.get(productId) || 0) + quantity);
  }
  return [...grouped].map(([product_id, quantity]) => ({ product_id, quantity }));
}

async function createOrder(organizationId, customerId, { address_id, items }) {
  const lines = normalizeItems(items);

  // 1. La dirección debe ser del cliente (la BD también lo exige con la FK compuesta)
  const address = unwrap(
    await supabase
      .from('addresses')
      .select('id')
      .eq('id', address_id)
      .eq('customer_id', customerId)
      .eq('status', 1)
      .maybeSingle()
  );
  if (!address) throw new HttpError(400, 'La dirección no existe o no es tuya');

  // 2. Productos activos de ESTA organización, con su precio y stock reales
  const products = unwrap(
    await supabase
      .from('products')
      .select('id, name, price, stock')
      .eq('organization_id', organizationId)
      .eq('status', 1)
      .in('id', lines.map((l) => l.product_id))
  );
  const productsById = Object.fromEntries(products.map((p) => [p.id, p]));

  let totalCents = 0;
  for (const line of lines) {
    const product = productsById[line.product_id];
    if (!product) throw new HttpError(400, `El producto ${line.product_id} no existe en esta tienda`);
    if (product.stock < line.quantity) {
      throw new HttpError(409, `Stock insuficiente para "${product.name}" (disponible: ${product.stock})`);
    }
    totalCents += toCents(product.price) * line.quantity;
  }

  // 3. Cabecera del pedido
  const order = unwrap(
    await supabase
      .from('orders')
      .insert({ customer_id: customerId, address_id, total: fromCents(totalCents) })
      .select('*')
      .single()
  );

  try {
    // 4. Ítems con el precio del momento de la compra
    unwrap(
      await supabase.from('order_items').insert(
        lines.map((l) => ({ order_id: order.id, product_id: l.product_id, quantity: l.quantity, unit_price: productsById[l.product_id].price }))
      )
    );
    // 5. Primer estado del historial
    await addTracking(order.id, 'PENDING', 'Pedido creado desde la tienda', null);
  } catch (err) {
    // supabase-js no maneja transacciones: si algo falla, deshacemos lo creado
    await supabase.from('order_tracking').delete().eq('order_id', order.id);
    await supabase.from('order_items').delete().eq('order_id', order.id);
    await supabase.from('orders').delete().eq('id', order.id);
    throw err;
  }

  // 6. Descontar stock
  for (const line of lines) {
    const product = productsById[line.product_id];
    unwrap(await supabase.from('products').update({ stock: product.stock - line.quantity }).eq('id', product.id));
  }

  return getDetail(organizationId, order.id, customerId);
}

// ---------------------------------------------------------------------
// Cambio de estado (administrador) y pago (cliente)
// ---------------------------------------------------------------------

async function changeStatus(organizationId, orderId, newCode, notes, auth) {
  await findOrder(organizationId, orderId);
  const current = await getCurrentStatusCode(orderId);
  const allowed = NEXT_STATUSES[current] || [];
  if (!allowed.includes(newCode)) {
    throw new HttpError(409, `No se puede pasar de ${current} a ${newCode}. Permitidos: ${allowed.join(', ') || 'ninguno'}`);
  }
  let finalNotes = notes || null;
  if (newCode === 'CANCELLED') {
    // Si el cliente ya pagó, se le devuelve el dinero por el mismo medio de pago
    const payments = unwrap(
      await supabase.from('payments').select('method, amount, result').eq('order_id', orderId).eq('status', 1)
    );
    const refund = getRefund(payments);
    if (refund) {
      const refundNote = `Se devolverán S/ ${refund.amount.toFixed(2)} al cliente por ${refund.methods.join(', ')}`;
      finalNotes = notes ? `${refundNote}. ${notes}` : refundNote;
    }
    await restoreStock(orderId);
  }
  await addTracking(orderId, newCode, finalNotes, auth);
  return getDetail(organizationId, orderId);
}

/**
 * Devolución de un pedido cancelado = suma de sus pagos APROBADOS.
 * No se guarda en otra tabla: se calcula a partir de payments (sin pago aprobado no hay nada que devolver).
 * Es simulada, igual que el pago.
 */
function getRefund(payments) {
  const approved = payments.filter((p) => p.result === 'APPROVED');
  if (approved.length === 0) return null;
  const cents = approved.reduce((sum, p) => sum + toCents(p.amount), 0);
  return { amount: fromCents(cents), methods: [...new Set(approved.map((p) => p.method))], status: 'IN_PROCESS' };
}

/** Al cancelar un pedido, sus productos vuelven al stock. */
async function restoreStock(orderId) {
  const items = unwrap(await supabase.from('order_items').select('product_id, quantity').eq('order_id', orderId));
  for (const item of items) {
    const product = unwrap(await supabase.from('products').select('id, stock').eq('id', item.product_id).single());
    unwrap(await supabase.from('products').update({ stock: product.stock + item.quantity }).eq('id', product.id));
  }
}

/**
 * Pago simulado (no hay pasarela real). Si simulate_reject es true, el
 * banco "rechaza" el pago: queda registrado y el pedido sigue PENDING,
 * así el cliente puede volver a intentarlo.
 */
async function payOrder(organizationId, customerId, orderId, { method, simulate_reject }) {
  if (!PAYMENT_METHODS.includes(method)) {
    throw new HttpError(400, `Método de pago inválido. Usa: ${PAYMENT_METHODS.join(', ')}`);
  }
  const order = await findOrder(organizationId, orderId, customerId);
  const current = await getCurrentStatusCode(orderId);
  if (current !== 'PENDING') throw new HttpError(409, `El pedido ya no está pendiente de pago (estado: ${current})`);

  const result = simulate_reject ? 'REJECTED' : 'APPROVED';
  const payment = unwrap(
    await supabase
      .from('payments')
      .insert({
        order_id: orderId,
        method,
        amount: order.total,
        result,
        transaction_code: `SIM-${Date.now()}`,
      })
      .select('*')
      .single()
  );

  if (result === 'APPROVED') await addTracking(orderId, 'PAID', `Pago ${method} aprobado`, null);

  return { payment, order: await getDetail(organizationId, orderId, customerId) };
}

module.exports = {
  createOrder,
  getDetail,
  listForCustomer,
  listForOrganization,
  changeStatus,
  payOrder,
  NEXT_STATUSES,
  PAYMENT_METHODS,
};
