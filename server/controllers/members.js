import * as Member from '../models/Member.js';
import * as service from '../services/index.js';

export const index = (req, res) => res.json(Member.list());
export const create = (req, res) => res.status(201).json(service.createMember(req.body));
export const update = (req, res) => res.json(service.updateMember(req.params.id, req.body));
export const destroy = (req, res) => { service.removeMember(req.params.id); res.status(204).end(); };
