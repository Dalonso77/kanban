import { all, get, run, tx, now, update, actor } from '../db.js';

const SELECT = `SELECT i.*, p.key || '-' || i.number AS key,
    (SELECT COUNT(*) FROM comments c WHERE c.issue_id = i.id) AS comment_count,
    (SELECT COUNT(*) FROM checklist_items k WHERE k.issue_id = i.id) AS check_total,
    (SELECT COUNT(*) FROM checklist_items k WHERE k.issue_id = i.id AND k.done = 1) AS check_done
  FROM issues i JOIN projects p ON p.id = i.project_id`;
const parse = (row) => row && { ...row, labels: JSON.parse(row.labels) };

export const find = (id) => parse(get(`${SELECT} WHERE i.id = ?`, id));
export const findByKey = (projectId, number) => parse(get(`${SELECT} WHERE i.project_id = ? AND i.number = ?`, projectId, number));
export const listByProject = (projectId) =>
  all(`${SELECT} WHERE i.project_id = ? ORDER BY i.column_id, i.position`, projectId).map(parse);

export const detail = (id) => ({
  ...find(id),
  checklist: all('SELECT * FROM checklist_items WHERE issue_id = ? ORDER BY id', id),
  comments: all('SELECT * FROM comments WHERE issue_id = ? ORDER BY id DESC', id),
  activity: all('SELECT * FROM activity WHERE issue_id = ? ORDER BY id DESC', id),
});

export const log = (id, text) =>
  run('INSERT INTO activity (issue_id, text, created_at, actor) VALUES (?, ?, ?, ?)', id, text, now(), actor);

export const create = (projectId, i) => tx(() => {
  const { next_number } = get('SELECT next_number FROM projects WHERE id = ?', projectId);
  run('UPDATE projects SET next_number = next_number + 1 WHERE id = ?', projectId);
  const { next } = get('SELECT COALESCE(MAX(position) + 1, 0) AS next FROM issues WHERE column_id = ?', i.column_id);
  const t = now();
  const { lastInsertRowid } = run(
    `INSERT INTO issues (project_id, column_id, number, title, description, type, priority, assignee_id, labels, due_date, position, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    projectId, i.column_id, next_number, i.title, i.description ?? '', i.type ?? 'tarea', i.priority ?? 'media',
    i.assignee_id ?? null, JSON.stringify(i.labels ?? []), i.due_date ?? null, next, t, t);
  const id = Number(lastInsertRowid);
  log(id, 'Tarea creada');
  return find(id);
});

export const save = (id, fields, notes = []) => tx(() => {
  const f = { ...fields, updated_at: now() };
  if (f.labels) f.labels = JSON.stringify(f.labels);
  update('issues', id, f);
  notes.forEach((n) => log(id, n));
  return find(id);
});

/** Coloca la tarea en una columna: antes de `beforeId`, después de `afterId` o al final. */
export const move = (id, columnId, { beforeId, afterId }, note) => tx(() => {
  const ids = all('SELECT id FROM issues WHERE column_id = ? AND id <> ? ORDER BY position', columnId, id).map((r) => r.id);
  let at = ids.indexOf(beforeId);
  if (at < 0) at = ids.indexOf(afterId) + 1 || ids.length;
  ids.splice(at, 0, id);
  run('UPDATE issues SET column_id = ?, updated_at = ? WHERE id = ?', columnId, now(), id);
  ids.forEach((x, i) => run('UPDATE issues SET position = ? WHERE id = ?', i, x));
  if (note) log(id, note);
  return find(id);
});

export const remove = (id) => run('DELETE FROM issues WHERE id = ?', id);

export const addComment = (id, authorId, body) =>
  run('INSERT INTO comments (issue_id, author_id, body, created_at) VALUES (?, ?, ?, ?)', id, authorId, body, now());
export const findComment = (id) => get('SELECT * FROM comments WHERE id = ?', id);
export const removeComment = (id) => run('DELETE FROM comments WHERE id = ?', id);

export const addCheck = (id, text) => run('INSERT INTO checklist_items (issue_id, text) VALUES (?, ?)', id, text);
export const findCheck = (id) => get('SELECT * FROM checklist_items WHERE id = ?', id);
export const saveCheck = (id, fields) => update('checklist_items', id, fields);
export const removeCheck = (id) => run('DELETE FROM checklist_items WHERE id = ?', id);

/** Últimos movimientos de uno o de todos los proyectos. */
export const recentActivity = ({ projectId = null, since = '', limit = 50 }) => all(
  `SELECT a.created_at, a.actor, a.text, p.key || '-' || i.number AS key, i.title
   FROM activity a JOIN issues i ON i.id = a.issue_id JOIN projects p ON p.id = i.project_id
   WHERE (? IS NULL OR p.id = ?) AND a.created_at >= ? ORDER BY a.id DESC LIMIT ?`, projectId, projectId, since, limit);
