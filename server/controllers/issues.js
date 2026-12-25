import * as Issue from '../models/Issue.js';
import * as service from '../services/index.js';

export const show = (req, res) => res.json(Issue.detail(service.getIssue(req.params.id).id));
export const create = (req, res) => res.status(201).json(service.createIssue(req.params.id, req.body ?? {}));
export const update = (req, res) => res.json(service.updateIssue(req.params.id, req.body));
export const move = (req, res) => res.json(service.moveIssue(req.params.id, req.body?.column_id, req.body));
export const destroy = (req, res) => { service.removeIssue(req.params.id); res.status(204).end(); };

export const addComment = (req, res) => res.status(201).json(service.addComment(req.params.id, req.body));
export const removeComment = (req, res) => { Issue.removeComment(Number(req.params.id)); res.status(204).end(); };

export const addCheck = (req, res) => res.status(201).json(service.addCheck(req.params.id, req.body));
export const updateCheck = (req, res) => res.json(service.updateCheck(req.params.id, req.body));
export const removeCheck = (req, res) => res.json(service.removeCheck(req.params.id));
