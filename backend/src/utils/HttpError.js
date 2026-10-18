/**
 * Error con código HTTP. Los servicios lanzan HttpError y el middleware
 * errorHandler lo convierte en la respuesta JSON correspondiente.
 *   throw new HttpError(404, 'Producto no encontrado')
 */
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

module.exports = HttpError;
