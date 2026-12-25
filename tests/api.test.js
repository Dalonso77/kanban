import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.KANBAN_DB = join(mkdtempSync(join(tmpdir(), 'kanban-')), 'test.db');
const { createApp } = await import('../server/app.js');
let server, base;
before(() => new Promise((ok) => {
  server = createApp().listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}/api`; ok(); });
}));
after(() => { server.close(); server.closeAllConnections(); });

const api = async (method, path, body) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  return { status: r.status, data: r.status === 204 ? null : await r.json() };
};
const color = '#0f6e84';
const cols = ['Uno', 'Dos', 'Tres'].map((name) => ({ name, color }));
const board = async (k) => (await api('GET', `/projects/by-key/${k}`)).data;
const titles = (b, col) => b.issues.filter((i) => i.column_id === col.id).map((i) => i.title).join('');

test('crea un proyecto con sus columnas y rechaza claves repetidas o inválidas', async () => {
  assert.equal((await api('POST', '/projects', { name: 'P', key: 'aa', color, columns: cols })).status, 201);
  assert.deepEqual((await board('AA')).columns.map((c) => c.name), ['Uno', 'Dos', 'Tres']);
  assert.equal((await api('POST', '/projects', { name: 'P', key: 'AA', color, columns: cols })).status, 409);
  assert.equal((await api('POST', '/projects', { name: 'P', key: '1', color, columns: cols })).status, 400);
  assert.equal((await api('POST', '/projects', { name: '', key: 'BB', color, columns: cols })).status, 400);
  assert.equal((await api('POST', '/projects', { name: 'P', key: 'BB', color, columns: [] })).status, 400);
});

test('numera, ordena y mueve tareas', async () => {
  const { project, columns: [a, b] } = await board('AA');
  const ids = {};
  for (const title of 'ABCD') ids[title] = (await api('POST', `/projects/${project.id}/issues`, { title, column_id: a.id })).data.id;
  let s = await board('AA');
  assert.equal(titles(s, a), 'ABCD');
  assert.equal(s.issues.find((i) => i.title === 'C').key, 'AA-3');
  await api('POST', `/issues/${ids.D}/move`, { column_id: a.id, beforeId: ids.A });
  await api('POST', `/issues/${ids.A}/move`, { column_id: a.id, afterId: ids.C });
  assert.equal(titles(await board('AA'), a), 'DBCA');
  await api('POST', `/issues/${ids.B}/move`, { column_id: b.id });
  await api('POST', `/issues/${ids.C}/move`, { column_id: b.id, beforeId: ids.B });
  s = await board('AA');
  assert.equal(titles(s, a), 'DA');
  assert.equal(titles(s, b), 'CB');
  const d = (await api('GET', `/issues/${ids.B}`)).data;
  assert.equal(d.activity[0].text, 'Movida de Uno a Dos');
});

test('edita, comenta y lleva lista de pasos', async () => {
  const { issues: [i] } = await board('AA');
  const m = (await api('POST', '/members', { name: 'Ana', color })).data;
  assert.equal((await api('POST', '/members', { name: 'ana', color })).status, 409);
  const u = (await api('PATCH', `/issues/${i.id}`, { assignee_id: m.id, labels: ['x', 'X', 'y'], due_date: '2027-01-31', priority: 'alta' })).data;
  assert.deepEqual([u.assignee_id, u.labels, u.due_date], [m.id, ['x', 'y'], '2027-01-31']);
  assert.equal((await api('PATCH', `/issues/${i.id}`, { due_date: '2027-02-31' })).status, 400);
  assert.equal((await api('PATCH', `/issues/${i.id}`, { priority: 'x' })).status, 400);
  await api('POST', `/issues/${i.id}/comments`, { body: 'hola', author_id: m.id });
  const k = (await api('POST', `/issues/${i.id}/checklist`, { text: 'paso' })).data.checklist[0];
  const d = (await api('PATCH', `/checklist/${k.id}`, { done: true })).data;
  assert.deepEqual([d.comment_count, d.check_done, d.check_total], [1, 1, 1]);
  await api('DELETE', `/members/${m.id}`);
  assert.equal((await api('GET', `/issues/${i.id}`)).data.assignee_id, null);
});

test('configura columnas sin perder tareas', async () => {
  let { project, columns: [a, b, c] } = await board('AA');
  await api('PUT', `/projects/${project.id}/columns/order`, { ids: [c.id, b.id, a.id] });
  assert.deepEqual((await board('AA')).columns.map((x) => x.name), ['Tres', 'Dos', 'Uno']);
  assert.equal((await api('PUT', `/projects/${project.id}/columns/order`, { ids: [a.id] })).status, 409);
  assert.equal((await api('PATCH', `/columns/${a.id}`, { wip_limit: 3, is_done: true })).data.wip_limit, 3);
  assert.equal((await api('PATCH', `/columns/${a.id}`, { wip_limit: 0 })).status, 400);
  assert.equal((await api('DELETE', `/columns/${b.id}`)).status, 409);
  assert.equal((await api('DELETE', `/columns/${b.id}?moveTo=${a.id}`)).status, 204);
  assert.equal(titles(await board('AA'), a), 'DACB');
  assert.equal((await api('DELETE', `/columns/${c.id}`)).status, 204);
  assert.equal((await api('DELETE', `/columns/${a.id}`)).status, 400);
});

test('no mezcla proyectos y borra en cascada', async () => {
  const p = (await api('POST', '/projects', { name: 'Z', key: 'ZZ', color, columns: cols })).data;
  const aa = await board('AA');
  assert.equal((await api('POST', `/projects/${p.id}/issues`, { title: 't', column_id: aa.columns[0].id })).status, 400);
  assert.equal((await api('DELETE', `/projects/${aa.project.id}`)).status, 204);
  assert.equal((await api('GET', `/issues/${aa.issues[0].id}`)).status, 404);
  assert.equal((await api('GET', '/projects/by-key/AA')).status, 404);
});
