/**
 * Configuración de la aplicación Express (sin levantar el servidor,
 * así se puede reutilizar en pruebas).
 */
const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();

app.use(cors()); // permite que el frontend (otro puerto/dominio) consuma la API
app.use(express.json()); // lee cuerpos JSON (Content-Type: application/json)
app.use(morgan('dev')); // registra cada petición HTTP: método, ruta, código y tiempo

app.use('/api', routes);

// Frontend (tienda en / y panel en /admin.html): archivos estáticos de backend/public
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
