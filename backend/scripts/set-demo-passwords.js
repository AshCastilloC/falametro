/**
 * Los datos de prueba del SQL traen un password_hash de ejemplo que no
 * corresponde a ninguna contraseña. Este script les pone contraseñas
 * reales (hash bcrypt) para poder iniciar sesión en la demo:
 *
 *   Administradores (users):   Admin12345
 *   Clientes (customers):      Cliente12345
 *
 * Uso:  npm run demo-passwords
 */
const bcrypt = require('bcryptjs');
const supabase = require('../src/config/supabase');
const { SALT_ROUNDS } = require('../src/services/authService');

const ADMIN_PASSWORD = 'Admin12345';
const CUSTOMER_PASSWORD = 'Cliente12345';

async function main() {
  const adminHash = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);
  const customerHash = await bcrypt.hash(CUSTOMER_PASSWORD, SALT_ROUNDS);

  // Supabase exige un filtro en los UPDATE: gt('id', 0) = todas las filas
  const users = await supabase.from('users').update({ password_hash: adminHash }).gt('id', 0).select('email');
  if (users.error) throw users.error;
  const customers = await supabase.from('customers').update({ password_hash: customerHash }).gt('id', 0).select('email');
  if (customers.error) throw customers.error;

  console.log(`✔ ${users.data.length} administradores  -> contraseña: ${ADMIN_PASSWORD}`);
  users.data.forEach((u) => console.log(`    ${u.email}`));
  console.log(`✔ ${customers.data.length} clientes          -> contraseña: ${CUSTOMER_PASSWORD}`);
  customers.data.forEach((c) => console.log(`    ${c.email}`));
}

main().catch((err) => {
  console.error('Error:', err.message || err);
  process.exit(1);
});
