import { Router } from 'express';
import { version } from '../db.js';
import * as projects from '../controllers/projects.js';
import * as columns from '../controllers/columns.js';
import * as issues from '../controllers/issues.js';
import * as members from '../controllers/members.js';

const r = Router();

r.get('/version', (req, res) => res.json(version()));

r.get('/projects', projects.index);
r.post('/projects', projects.create);
r.get('/projects/by-key/:key', projects.showByKey);
r.patch('/projects/:id', projects.update);
r.delete('/projects/:id', projects.destroy);

r.post('/projects/:id/columns', columns.create);
r.put('/projects/:id/columns/order', columns.reorder);
r.patch('/columns/:id', columns.update);
r.delete('/columns/:id', columns.destroy);

r.post('/projects/:id/issues', issues.create);
r.get('/issues/:id', issues.show);
r.patch('/issues/:id', issues.update);
r.post('/issues/:id/move', issues.move);
r.delete('/issues/:id', issues.destroy);
r.post('/issues/:id/comments', issues.addComment);
r.delete('/comments/:id', issues.removeComment);
r.post('/issues/:id/checklist', issues.addCheck);
r.patch('/checklist/:id', issues.updateCheck);
r.delete('/checklist/:id', issues.removeCheck);

r.get('/members', members.index);
r.post('/members', members.create);
r.patch('/members/:id', members.update);
r.delete('/members/:id', members.destroy);

export default r;
