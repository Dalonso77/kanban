import { all, get, run, tx, now, update } from '../db.js';
import * as Column from './Column.js';
import * as Issue from './Issue.js';

export const find = (id) => get('SELECT * FROM projects WHERE id = ?', id);
export const findByKey = (key) => get('SELECT * FROM projects WHERE key = ?', key);

/** Proyectos con el número de tareas que hay en cada columna. */
export function list() {
  const cols = all(`SELECT c.id, c.project_id, c.name, c.color, c.is_done, COUNT(i.id) AS count
    FROM board_columns c LEFT JOIN issues i ON i.column_id = c.id
    GROUP BY c.id ORDER BY c.position`);
  return all('SELECT * FROM projects ORDER BY name COLLATE NOCASE').map((p) => ({
    ...p,
    columns: cols.filter((c) => c.project_id === p.id),
  }));
}

export const board = (id) => ({
  project: find(id),
  columns: Column.listByProject(id),
  issues: Issue.listByProject(id),
});

export const create = ({ columns, ...p }) => tx(() => {
  const { lastInsertRowid } = run(
    'INSERT INTO projects (key, name, description, color, created_at) VALUES (?, ?, ?, ?, ?)',
    p.key, p.name, p.description ?? '', p.color, now());
  const id = Number(lastInsertRowid);
  columns.forEach((c) => Column.create(id, c));
  return find(id);
});

export const save = (id, fields) => { update('projects', id, fields); return find(id); };
export const remove = (id) => run('DELETE FROM projects WHERE id = ?', id);
