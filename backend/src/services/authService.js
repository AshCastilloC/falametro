/**
 * Inicio de sesión y registro.
 *  - Usuarios del panel: tabla users (cada uno pertenece a una organización
 *    y tiene un rol de la tabla roles).
 *  - Clientes: tabla customers (se registran en la tienda de una organización).
 * Las contraseñas se guardan como hash bcrypt, nunca en texto plano.
 */
const bcrypt = require('bcryptjs');
const supabase = require('../config/supabase');
const HttpError = require('../utils/HttpError');
const { unwrap } = require('../utils/db');
const { signToken } = require('../utils/tokens');

const SALT_ROUNDS = 10;
// Mismo mensaje para "no existe" y "contraseña mala": no revelamos qué correos están registrados
const INVALID_LOGIN = 'Correo o contraseña incorrectos';

async function loginAdmin(email, password) {
  const user = unwrap(
    await supabase
      .from('users')
      .select('id, organization_id, role_id, username, email, full_name, password_hash, organizations!fk_users_organization(slug, name), roles!fk_users_role(code, name)')
      .eq('email', email)
      .eq('status', 1)
      .maybeSingle()
  );
  if (!user || !(await bcrypt.compare(password, user.password_hash))) throw new HttpError(401, INVALID_LOGIN);

  const { password_hash: _omit, ...profile } = user;
  return {
    token: signToken({ id: user.id, role: 'admin', organizationId: user.organization_id, roleCode: user.roles.code }),
    user: profile,
  };
}

async function registerCustomer(organizationId, data) {
  const password_hash = await bcrypt.hash(data.password, SALT_ROUNDS);
  const { password: _omit, ...fields } = data;
  const customer = unwrap(
    await supabase
      .from('customers')
      .insert({ ...fields, password_hash, organization_id: organizationId })
      .select('id, organization_id, first_name, last_name, document_number, phone, email')
      .single()
  );
  return {
    token: signToken({ id: customer.id, role: 'customer', organizationId }),
    customer,
  };
}

async function loginCustomer(organizationId, email, password) {
  const customer = unwrap(
    await supabase
      .from('customers')
      .select('id, organization_id, first_name, last_name, document_number, phone, email, password_hash')
      .eq('organization_id', organizationId)
      .eq('email', email)
      .eq('status', 1)
      .maybeSingle()
  );
  if (!customer || !(await bcrypt.compare(password, customer.password_hash))) throw new HttpError(401, INVALID_LOGIN);

  const { password_hash: _omit, ...profile } = customer;
  return {
    token: signToken({ id: customer.id, role: 'customer', organizationId }),
    customer: profile,
  };
}

module.exports = { loginAdmin, registerCustomer, loginCustomer, SALT_ROUNDS };
