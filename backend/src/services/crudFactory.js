/**
 * Fábrica de CRUD para tablas que pertenecen a una organización
 * (categories, sellers, products). Todas las consultas filtran por
 * organization_id, así una tienda nunca ve ni modifica datos de otra.
 *
 * El borrado es LÓGICO: remove() pone status = 0 en vez de hacer DELETE.
 */
const supabase = require('../config/supabase');
const HttpError = require('../utils/HttpError');
const { unwrap } = require('../utils/db');
const { auditCreate, auditUpdate } = require('../utils/audit');

function createOrgCrud(table, { label }) {
  async function list(organizationId, { includeInactive = false, filters = (q) => q } = {}) {
    let query = supabase.from(table).select('*').eq('organization_id', organizationId);
    if (!includeInactive) query = query.eq('status', 1);
    return unwrap(await filters(query).order('id'));
  }

  async function getById(organizationId, id, { includeInactive = false } = {}) {
    let query = supabase.from(table).select('*').eq('organization_id', organizationId).eq('id', id);
    if (!includeInactive) query = query.eq('status', 1);
    const row = unwrap(await query.maybeSingle());
    if (!row) throw new HttpError(404, `${label} no encontrado(a)`);
    return row;
  }

  async function create(organizationId, data, auth) {
    const row = { ...data, organization_id: organizationId, ...auditCreate(auth) };
    return unwrap(await supabase.from(table).insert(row).select('*').single());
  }

  async function update(organizationId, id, data, auth) {
    const row = unwrap(
      await supabase
        .from(table)
        .update({ ...data, ...auditUpdate(auth) })
        .eq('organization_id', organizationId)
        .eq('id', id)
        .select('*')
        .maybeSingle()
    );
    if (!row) throw new HttpError(404, `${label} no encontrado(a)`);
    return row;
  }

  async function remove(organizationId, id, auth) {
    return update(organizationId, id, { status: 0 }, auth);
  }

  return { list, getById, create, update, remove };
}

module.exports = { createOrgCrud };
