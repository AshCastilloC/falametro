/**
 * Organizaciones (tiendas) que usan el sistema.
 */
const supabase = require('../config/supabase');
const HttpError = require('../utils/HttpError');
const { unwrap } = require('../utils/db');
const { auditCreate } = require('../utils/audit');

const PUBLIC_FIELDS = 'id, name, slug, email, phone, logo_url';

async function getActiveBySlug(slug) {
  const org = unwrap(
    await supabase.from('organizations').select(PUBLIC_FIELDS).eq('slug', slug).eq('status', 1).maybeSingle()
  );
  if (!org) throw new HttpError(404, `La organización "${slug}" no existe o está inactiva`);
  return org;
}

async function listActive() {
  return unwrap(await supabase.from('organizations').select(PUBLIC_FIELDS).eq('status', 1).order('id'));
}

async function create(data, auth) {
  return unwrap(
    await supabase.from('organizations').insert({ ...data, ...auditCreate(auth) }).select(PUBLIC_FIELDS).single()
  );
}

module.exports = { getActiveBySlug, listActive, create };
