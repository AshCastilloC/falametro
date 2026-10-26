/**
 * Envuelve un controlador async para que cualquier error llegue a next()
 * y lo procese errorHandler (Express 4 no lo hace solo con async/await).
 */
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
