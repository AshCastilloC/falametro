/**
 * Mini "framework" de modelos.
 *
 * Cada modelo describe los campos de una tabla con sus reglas
 * (tipo, obligatorio, largo máximo, mínimo, formato...). Antes de llegar a
 * la base de datos, todo dato que envía el cliente pasa por model.validate():
 *   - descarta los campos que no están en el modelo (id, status, created_id...)
 *   - convierte tipos ("15" -> 15) y limpia espacios
 *   - junta TODOS los errores y responde 400 con el detalle por campo
 *
 * Las mismas reglas también existen en la BD (NOT NULL, CHECK, UNIQUE);
 * el modelo las valida antes para dar mensajes claros al usuario.
 */
const HttpError = require('../utils/HttpError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Un validador por tipo: recibe el valor y la regla; devuelve [valorLimpio, mensajeDeError]
const TYPES = {
  string(value, rule) {
    if (typeof value !== 'string') return [value, 'debe ser texto'];
    const v = value.trim();
    if (rule.min && v.length < rule.min) return [v, `debe tener al menos ${rule.min} caracteres`];
    if (rule.max && v.length > rule.max) return [v, `debe tener como máximo ${rule.max} caracteres`];
    if (rule.pattern && !rule.pattern.test(v)) return [v, rule.patternMessage || 'tiene un formato inválido'];
    return [v, null];
  },
  email(value, rule) {
    const [v, error] = TYPES.string(value, rule);
    if (error) return [v, error];
    return EMAIL_RE.test(v) ? [v.toLowerCase(), null] : [v, 'debe ser un correo válido'];
  },
  int(value, rule) {
    const v = Number(value);
    if (value === '' || !Number.isInteger(v)) return [value, 'debe ser un número entero'];
    if (rule.min !== undefined && v < rule.min) return [v, `debe ser mayor o igual a ${rule.min}`];
    return [v, null];
  },
  decimal(value, rule) {
    const v = Number(value);
    if (value === '' || !Number.isFinite(v)) return [value, 'debe ser un número'];
    if (rule.min !== undefined && v < rule.min) return [v, `debe ser mayor o igual a ${rule.min}`];
    // tolerancia por la forma en que JS guarda decimales (899.9 * 100 = 89990.00000000001)
    if (Math.abs(Math.round(v * 100) - v * 100) > 1e-6) return [v, 'admite como máximo 2 decimales'];
    return [v, null];
  },
  boolean(value) {
    return typeof value === 'boolean' ? [value, null] : [value, 'debe ser true o false'];
  },
  enum(value, rule) {
    return rule.values.includes(value) ? [value, null] : [value, `debe ser uno de: ${rule.values.join(', ')}`];
  },
};

/**
 * @param {string} name   nombre del modelo (para los mensajes)
 * @param {object} fields { campo: { type, required, max, min, pattern, values } }
 */
function defineModel(name, fields) {
  /**
   * @param {object} data           cuerpo de la petición
   * @param {object} options.partial true en actualizaciones (PUT): ningún campo es obligatorio
   * @returns {object} datos limpios, listos para guardar
   */
  function validate(data, { partial = false } = {}) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new HttpError(400, `Datos de ${name} inválidos: se esperaba un objeto JSON`);
    }
    const clean = {};
    const errors = [];

    for (const [field, rule] of Object.entries(fields)) {
      const value = data[field];
      const empty = value === undefined || value === null || value === '';

      if (empty) {
        if (rule.required && !partial) errors.push({ field, message: 'es obligatorio' });
        else if (value === null && !rule.required) clean[field] = null; // permite vaciar campos opcionales
        continue;
      }

      const [cleanValue, error] = TYPES[rule.type](value, rule);
      if (error) errors.push({ field, message: error });
      else clean[field] = cleanValue;
    }

    if (errors.length > 0) {
      throw new HttpError(400, `Datos de ${name} inválidos`, errors);
    }
    if (partial && Object.keys(clean).length === 0) {
      throw new HttpError(400, 'No se envió ningún campo para actualizar');
    }
    return clean;
  }

  return { name, fields, validate };
}

module.exports = { defineModel };
