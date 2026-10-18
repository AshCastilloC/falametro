/**
 * Mapa general de la API (todo bajo /api).
 */
const express = require('express');

const router = express.Router();

// Estado del servidor (comprobación del API)
router.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

module.exports = router;
