/**
 * Clientes y sus direcciones de envío.
 */
const supabase = require('../config/supabase');
const HttpError = require('../utils/HttpError');
const { unwrap } = require('../utils/db');
const { auditCreate } = require('../utils/audit');

const PROFILE_FIELDS = 'id, organization_id, first_name, last_name, document_number, phone, email, status, created';

async function listByOrganization(organizationId) {
  return unwrap(
    await supabase.from('customers').select(PROFILE_FIELDS).eq('organization_id', organizationId).order('id')
  );
}

async function getProfile(organizationId, customerId) {
  const customer = unwrap(
    await supabase
      .from('customers')
      .select(PROFILE_FIELDS)
      .eq('organization_id', organizationId)
      .eq('id', customerId)
      .maybeSingle()
  );
  if (!customer) throw new HttpError(404, 'Cliente no encontrado');
  return customer;
}

async function listAddresses(customerId) {
  return unwrap(
    await supabase.from('addresses').select('*').eq('customer_id', customerId).eq('status', 1).order('id')
  );
}

async function addAddress(customerId, data, auth) {
  // Si la nueva dirección es la principal, las demás dejan de serlo
  if (data.is_default) {
    unwrap(await supabase.from('addresses').update({ is_default: false }).eq('customer_id', customerId));
  }
  return unwrap(
    await supabase
      .from('addresses')
      .insert({ ...data, customer_id: customerId, ...auditCreate(auth) })
      .select('*')
      .single()
  );
}

module.exports = { listByOrganization, getProfile, listAddresses, addAddress };
