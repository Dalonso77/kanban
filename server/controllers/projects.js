import * as Project from '../models/Project.js';
import * as service from '../services/index.js';
import { found } from './validate.js';

export const index = (req, res) => res.json(Project.list());
export const showByKey = (req, res) => {
  const p = found(Project.findByKey(req.params.key.toUpperCase()), 'Ese proyecto');
  res.json(Project.board(p.id));
};
export const create = (req, res) => res.status(201).json(service.createProject(req.body));
export const update = (req, res) => res.json(service.updateProject(req.params.id, req.body));
export const destroy = (req, res) => { service.removeProject(req.params.id); res.status(204).end(); };
