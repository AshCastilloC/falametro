/**
 * Manejo centralizado de errores: toda la API responde los errores
 * con el mismo formato JSON y el código HTTP correcto.
 *   { "error": "Producto no encontrado" }
 */
const HttpError = require('../utils/HttpError');

function notFound(req, res, next) {
  next(new HttpError(404, `Ruta no encontrada: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  // JSON mal formado en el cuerpo de la petición
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido' });
  }

  const status = err instanceof HttpError ? err.status : 500;
  if (status === 500) console.error(err); // solo los errores inesperados van a la consola

  const body = { error: status === 500 && !(err instanceof HttpError) ? 'Error interno del servidor' : err.message };
  if (err.details) body.details = err.details;
  res.status(status).json(body);
}

module.exports = { notFound, errorHandler };
