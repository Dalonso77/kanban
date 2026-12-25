import { all, get, run, update } from '../db.js';

export const list = () => all('SELECT * FROM members ORDER BY name');
export const find = (id) => get('SELECT * FROM members WHERE id = ?', id);
export const create = ({ name, color }) =>
  find(Number(run('INSERT INTO members (name, color) VALUES (?, ?)', name, color).lastInsertRowid));
export const save = (id, fields) => { update('members', id, fields); return find(id); };
export const remove = (id) => run('DELETE FROM members WHERE id = ?', id);
