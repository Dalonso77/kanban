// Reglas del negocio. Las usan por igual la web (controladores) y el servidor MCP.
import { backup, tx } from '../db.js';
import * as Column from '../models/Column.js';
import * as Issue from '../models/Issue.js';
import * as Member from '../models/Member.js';
import * as Project from '../models/Project.js';
import { HttpError, found, pick, rules } from '../controllers/validate.js';

/* Proyectos */
const uniqueKey = (key, id) => {
  const other = Project.findByKey(key);
  if (other && other.id !== id) throw new HttpError(409, `La clave ${key} ya la usa “${other.name}”.`);
};
export const getProject = (id) => found(Project.find(Number(id)), 'Ese proyecto');

export function createProject(input) {
  const data = pick(rules.project, input, ['name', 'key', 'color']);
  const cols = input?.columns;
  if (!Array.isArray(cols) || !cols.length || cols.length > 20) throw new HttpError(400, 'El tablero necesita entre 1 y 20 columnas.');
  data.columns = cols.map((c) => pick(rules.column, c, ['name', 'color']));
  uniqueKey(data.key);
  return Project.create(data);
}
export function updateProject(id, input) {
  const p = getProject(id);
  const data = pick(rules.project, input);
  if (data.key) uniqueKey(data.key, p.id);
  return Project.save(p.id, data);
}
/** Antes de borrar deja una copia de la base. */
export function removeProject(id) {
  const p = getProject(id);
  const file = backup();
  Project.remove(p.id);
  return file;
}

/* Columnas */
export const getColumn = (id) => found(Column.find(Number(id)), 'Esa columna');
const columnOf = (projectId, id) => {
  const c = Column.find(Number(id));
  if (!c || c.project_id !== projectId) throw new HttpError(400, 'Esa columna no es de este proyecto.');
  return c;
};
export function createColumn(projectId, input) {
  const p = getProject(projectId);
  if (Column.listByProject(p.id).length >= 20) throw new HttpError(400, 'Un tablero admite hasta 20 columnas.');
  return Column.create(p.id, pick(rules.column, input, ['name', 'color']));
}
export const updateColumn = (id, input) => Column.save(getColumn(id).id, pick(rules.column, input));
export function reorderColumns(projectId, ids) {
  const current = Column.listByProject(Number(projectId)).map((c) => c.id);
  const same = Array.isArray(ids) && ids.length === current.length && current.every((id) => ids.includes(id));
  if (!same) throw new HttpError(409, 'La lista no coincide con las columnas actuales del tablero. Recárgalo.');
  Column.reorder(ids);
  return Column.listByProject(Number(projectId));
}
export function removeColumn(id, moveTo) {
  const c = getColumn(id);
  if (Column.listByProject(c.project_id).length === 1) throw new HttpError(400, 'El tablero necesita al menos una columna.');
  let target = null;
  if (Column.countIssues(c.id)) {
    target = Column.find(Number(moveTo));
    if (!target || target.project_id !== c.project_id || target.id === c.id) {
      throw new HttpError(409, 'La columna tiene tareas. Elige a qué columna pasarlas.');
    }
  }
  tx(() => {
    if (target) Issue.listByProject(c.project_id).filter((i) => i.column_id === c.id).forEach((i) => Issue.log(i.id, `Movida de ${c.name} a ${target.name} al eliminar la columna`));
    Column.remove(c.id, target?.id);
  });
}

/* Tareas */
export const getIssue = (id) => found(Issue.find(Number(id)), 'Esa tarea');
const checkMember = (id) => { if (id) found(Member.find(id), 'Esa persona'); };

export function createIssue(projectId, input) {
  const p = getProject(projectId);
  const data = pick(rules.issue, input, ['title']);
  checkMember(data.assignee_id);
  data.column_id = columnOf(p.id, input.column_id).id;
  return Issue.create(p.id, data);
}

const NAMES = { title: 'Título', description: 'Descripción', type: 'Tipo', priority: 'Prioridad', assignee_id: 'Responsable', due_date: 'Fecha límite', labels: 'Etiquetas' };
const say = (k, v) => {
  if (k === 'assignee_id') return v ? Member.find(v)?.name : 'sin asignar';
  if (k === 'labels') return v.length ? v.join(', ') : 'ninguna';
  return v || 'sin fecha';
};
export function updateIssue(id, input) {
  const old = getIssue(id);
  const data = pick(rules.issue, input);
  checkMember(data.assignee_id);
  const notes = [];
  for (const k of Object.keys(data)) {
    if (JSON.stringify(data[k]) === JSON.stringify(old[k])) { delete data[k]; continue; }
    notes.push(k === 'title' ? `Título: antes “${old.title}”`
      : k === 'description' ? 'Descripción: texto actualizado'
        : `${NAMES[k]}: de ${say(k, old[k])} a ${say(k, data[k])}`);
  }
  return notes.length ? Issue.save(old.id, data, notes) : old;
}
export function moveIssue(id, columnId, where = {}) {
  const issue = getIssue(id);
  const to = columnOf(issue.project_id, columnId);
  const note = to.id !== issue.column_id ? `Movida de ${Column.find(issue.column_id).name} a ${to.name}` : null;
  return Issue.move(issue.id, to.id, { beforeId: where.beforeId ?? null, afterId: where.afterId ?? null }, note);
}
/** Antes de borrar deja una copia de la base. */
export function removeIssue(id) {
  const i = getIssue(id);
  const file = backup();
  Issue.remove(i.id);
  return file;
}
export function addComment(id, input) {
  const i = getIssue(id);
  const { body, author_id = null } = pick(rules.comment, input, ['body']);
  checkMember(author_id);
  Issue.addComment(i.id, author_id, body);
  return Issue.detail(i.id);
}
export function addCheck(id, input) {
  const i = getIssue(id);
  Issue.addCheck(i.id, pick(rules.check, input, ['text']).text);
  return Issue.detail(i.id);
}
const getCheck = (id) => found(Issue.findCheck(Number(id)), 'Ese paso');
export function updateCheck(id, input) {
  const k = getCheck(id);
  Issue.saveCheck(k.id, pick(rules.check, input));
  return Issue.detail(k.issue_id);
}
export function removeCheck(id) {
  const k = getCheck(id);
  Issue.removeCheck(k.id);
  return Issue.detail(k.issue_id);
}

/* Personas */
const unique = (fn) => {
  try { return fn(); } catch (e) {
    if (/UNIQUE/.test(e.message)) throw new HttpError(409, 'Ya hay una persona con ese nombre.');
    throw e;
  }
};
export const getMember = (id) => found(Member.find(Number(id)), 'Esa persona');
export const createMember = (input) => unique(() => Member.create(pick(rules.member, input, ['name', 'color'])));
export const updateMember = (id, input) => unique(() => Member.save(getMember(id).id, pick(rules.member, input)));
export const removeMember = (id) => Member.remove(getMember(id).id);
