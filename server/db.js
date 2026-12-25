// Conexión a SQLite y esquema. Usa el módulo integrado de Node (sin compilar nada).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const dbFile = process.env.KANBAN_DB || join(root, 'data', 'kanban.db');
mkdirSync(dirname(dbFile), { recursive: true });

export const db = new DatabaseSync(dbFile);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 3000;

  CREATE TABLE IF NOT EXISTS members (
    id    INTEGER PRIMARY KEY,
    name  TEXT NOT NULL COLLATE NOCASE UNIQUE,
    color TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS projects (
    id          INTEGER PRIMARY KEY,
    key         TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    color       TEXT NOT NULL,
    next_number INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS board_columns (
    id         INTEGER PRIMARY KEY,
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    color      TEXT NOT NULL,
    wip_limit  INTEGER,
    is_done    INTEGER NOT NULL DEFAULT 0,
    position   INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS issues (
    id          INTEGER PRIMARY KEY,
    project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    column_id   INTEGER NOT NULL REFERENCES board_columns(id) ON DELETE CASCADE,
    number      INTEGER NOT NULL,
    title       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    type        TEXT NOT NULL DEFAULT 'tarea',
    priority    TEXT NOT NULL DEFAULT 'media',
    assignee_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
    labels      TEXT NOT NULL DEFAULT '[]',
    due_date    TEXT,
    position    INTEGER NOT NULL,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    UNIQUE (project_id, number)
  );
  CREATE TABLE IF NOT EXISTS checklist_items (
    id       INTEGER PRIMARY KEY,
    issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    text     TEXT NOT NULL,
    done     INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS comments (
    id         INTEGER PRIMARY KEY,
    issue_id   INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    author_id  INTEGER REFERENCES members(id) ON DELETE SET NULL,
    body       TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS activity (
    id         INTEGER PRIMARY KEY,
    issue_id   INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    text       TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ix_columns_project ON board_columns(project_id, position);
  CREATE INDEX IF NOT EXISTS ix_issues_column   ON issues(column_id, position);
  CREATE INDEX IF NOT EXISTS ix_checklist_issue ON checklist_items(issue_id);
  CREATE INDEX IF NOT EXISTS ix_comments_issue  ON comments(issue_id);
  CREATE INDEX IF NOT EXISTS ix_activity_issue  ON activity(issue_id);
`);

// Bases creadas antes de que existiera el autor en el historial.
if (!db.prepare('PRAGMA table_info(activity)').all().some((c) => c.name === 'actor')) {
  try { db.exec('ALTER TABLE activity ADD COLUMN actor TEXT'); } catch (e) { if (!/duplicate column/.test(e.message)) throw e; }
}

/** Quién hace los cambios en este proceso: null en la web, el nombre del agente en el MCP. */
export let actor = null;
export const setActor = (name) => { actor = name; };

/** Cambia cada vez que alguien escribe en la base, desde este u otro proceso. */
export const version = () =>
  `${db.prepare('PRAGMA data_version').get().data_version}-${db.prepare('SELECT total_changes() AS n').get().n}`;

/** Copia completa de la base en data/respaldos. Conserva las 30 más recientes. */
export function backup() {
  const dir = join(dirname(dbFile), 'respaldos');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `kanban-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}.db`);
  db.prepare('VACUUM INTO ?').run(file);
  readdirSync(dir).filter((f) => /^kanban-.*\.db$/.test(f)).sort().slice(0, -30).forEach((f) => rmSync(join(dir, f)));
  return file;
}

const cache = new Map();
const stmt = (sql) => {
  if (!cache.has(sql)) cache.set(sql, db.prepare(sql));
  return cache.get(sql);
};
export const all = (sql, ...p) => stmt(sql).all(...p);
export const get = (sql, ...p) => stmt(sql).get(...p);
export const run = (sql, ...p) => stmt(sql).run(...p);
export const now = () => new Date().toISOString();

let depth = 0;
export function tx(fn) {
  if (depth) return fn();
  db.exec('BEGIN IMMEDIATE');
  depth++;
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  } finally {
    depth--;
  }
}

/** UPDATE parcial. `fields` solo lleva nombres de columna escritos en los modelos. */
export function update(table, id, fields) {
  const keys = Object.keys(fields);
  if (!keys.length) return;
  run(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...keys.map((k) => fields[k]), id);
}
