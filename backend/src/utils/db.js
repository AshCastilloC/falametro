/**
 * Utilidades para leer las respuestas de Supabase.
 * supabase-js nunca lanza errores: devuelve { data, error }.
 * unwrap() revisa el error y lo traduce a un HttpError con el código
 * HTTP adecuado según el código de error de PostgreSQL.
 */
const HttpError = require('./HttpError');

// Códigos de PostgreSQL más comunes -> código HTTP
const PG_ERRORS = {
  23505: [409, 'Ya existe un registro con esos datos (valor duplicado)'],
  23503: [400, 'Referencia inválida: el registro relacionado no existe o es de otra organización'],
  23514: [400, 'Algún valor no cumple las reglas de la tabla (CHECK)'],
  23502: [400, 'Falta un campo obligatorio'],
  P0001: [400, null], // RAISE EXCEPTION de nuestros triggers: se usa su propio mensaje
  PGRST116: [404, 'Registro no encontrado'], // .single() sin resultados
};

function unwrap({ data, error }) {
  if (!error) return data;
  const mapped = PG_ERRORS[error.code];
  if (mapped) throw new HttpError(mapped[0], mapped[1] || error.message, error.details);
  throw new HttpError(500, 'Error de base de datos', error.message);
}

module.exports = { unwrap };
