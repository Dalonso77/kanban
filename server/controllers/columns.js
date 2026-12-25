import * as service from '../services/index.js';

export const create = (req, res) => res.status(201).json(service.createColumn(req.params.id, req.body));
export const update = (req, res) => res.json(service.updateColumn(req.params.id, req.body));
export const reorder = (req, res) => res.json(service.reorderColumns(req.params.id, req.body?.ids));
export const destroy = (req, res) => { service.removeColumn(req.params.id, req.query.moveTo); res.status(204).end(); };
