import { all, get, run, tx, update } from '../db.js';

export const find = (id) => get('SELECT * FROM board_columns WHERE id = ?', id);
export const listByProject = (projectId) =>
  all('SELECT * FROM board_columns WHERE project_id = ? ORDER BY position', projectId);

export function create(projectId, c) {
  const { next } = get('SELECT COALESCE(MAX(position) + 1, 0) AS next FROM board_columns WHERE project_id = ?', projectId);
  const { lastInsertRowid } = run(
    'INSERT INTO board_columns (project_id, name, color, wip_limit, is_done, position) VALUES (?, ?, ?, ?, ?, ?)',
    projectId, c.name, c.color, c.wip_limit ?? null, c.is_done ?? 0, next);
  return find(Number(lastInsertRowid));
}

export const save = (id, fields) => { update('board_columns', id, fields); return find(id); };

export const reorder = (ids) => tx(() =>
  ids.forEach((id, i) => run('UPDATE board_columns SET position = ? WHERE id = ?', i, id)));

export const countIssues = (id) => get('SELECT COUNT(*) AS n FROM issues WHERE column_id = ?', id).n;

/** Elimina la columna pasando antes sus tareas al final de otra. */
export const remove = (id, moveTo) => tx(() => {
  if (moveTo) {
    const { next } = get('SELECT COALESCE(MAX(position) + 1, 0) AS next FROM issues WHERE column_id = ?', moveTo);
    run('UPDATE issues SET column_id = ?, position = position + ? WHERE column_id = ?', moveTo, next, id);
  }
  run('DELETE FROM board_columns WHERE id = ?', id);
});
