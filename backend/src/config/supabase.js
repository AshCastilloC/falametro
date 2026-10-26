/**
 * Cliente único de Supabase para todo el backend.
 * Usa la service_role key: tiene acceso completo a las tablas, por eso
 * este cliente solo existe en el servidor y nunca se envía al navegador.
 */
const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

const supabase = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

module.exports = supabase;
