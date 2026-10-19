/**
 * Controlador genérico de CRUD para recursos de una organización
 * (categorías, vendedores, productos). Evita repetir el mismo código
 * en cada recurso: solo cambian el servicio y el modelo que valida los datos.
 */
const { toId } = require('../utils/validate');

function createCrudController(service, model) {
  return {
    // GET    /admin/<recurso>        (incluye inactivos, para el panel)
    async list(req, res) {
      res.json(await service.list(req.organization.id, { includeInactive: true }));
    },
    // GET    /admin/<recurso>/:id
    async getById(req, res) {
      res.json(await service.getById(req.organization.id, toId(req.params.id), { includeInactive: true }));
    },
    // POST   /admin/<recurso>        (el modelo exige los campos obligatorios)
    async create(req, res) {
      const data = model.validate(req.body);
      res.status(201).json(await service.create(req.organization.id, data, req.auth));
    },
    // PUT    /admin/<recurso>/:id    (actualización parcial: solo los campos enviados)
    async update(req, res) {
      const data = model.validate(req.body, { partial: true });
      res.json(await service.update(req.organization.id, toId(req.params.id), data, req.auth));
    },
    // DELETE /admin/<recurso>/:id    (borrado lógico: status = 0)
    async remove(req, res) {
      await service.remove(req.organization.id, toId(req.params.id), req.auth);
      res.status(204).end();
    },
  };
}

module.exports = { createCrudController };
