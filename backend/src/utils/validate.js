/**
 * Validaciones simples de la petición (login, parámetros de la URL).
 * Las validaciones de cada entidad están en src/models.
 */
const HttpError = require('./HttpError');

/** Lanza 400 si falta alguno de los campos indicados. */
function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || body[f] === '');
  if (missing.length > 0) {
    throw new HttpError(400, `Faltan campos obligatorios: ${missing.join(', ')}`);
  }
}

/** Convierte un parámetro de la URL a entero positivo o lanza 400. */
function toId(value, name = 'id') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, `${name} inválido`);
  return id;
}

module.exports = { requireFields, toId };
