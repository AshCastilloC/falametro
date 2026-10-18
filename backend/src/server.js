/**
 * Punto de entrada: levanta el servidor HTTP.
 *   npm run dev   (se reinicia solo al guardar cambios)
 *   npm start
 */
const app = require('./app');
const env = require('./config/env');

app.listen(env.port, () => {
  console.log(`Falametro API escuchando en http://localhost:${env.port}/api`);
});
