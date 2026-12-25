import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { PRIORITIES, TYPES, colorFor, when } from '../lib/meta.js';
import { useStore } from '../lib/store.js';
import { TypeIcon } from './Card.jsx';
import { Avatar, CommitInput, Confirm, Dialog, Field, LabelsInput, Options, QuickAdd } from './ui.jsx';

function PersonSelect({ value, onChange, empty = 'Sin asignar', label }) {
  const { members, loadMembers, act } = useStore();
  const [adding, setAdding] = useState(false);
  if (adding) {
    return <CommitInput value="" autoFocus placeholder="Nombre y Enter" aria-label="Nombre de la persona nueva" maxLength={60}
      onBlurCapture={() => setTimeout(() => setAdding(false))}
      onCommit={(name) => act(async () => { const m = await api.post('/members', { name, color: colorFor(name) }); await loadMembers(); onChange(m.id); })} />;
  }
  return (
    <select aria-label={label} value={value ?? ''} onChange={(e) => (e.target.value === 'new' ? setAdding(true) : onChange(Number(e.target.value) || null))}>
      <option value="">{empty}</option>
      {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      <option value="new">+ Persona nueva…</option>
    </select>
  );
}
const labelsOf = (board) => [...new Set(board.issues.flatMap((i) => i.labels))];

export function NewIssue({ board, ops, onClose }) {
  const { act, toast } = useStore();
  const [d, setD] = useState({ title: '', description: '', type: 'tarea', priority: 'media', assignee_id: null, due_date: '', labels: [], column_id: board.columns[0].id });
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const submit = (e) => {
    e.preventDefault();
    act(async () => { const i = await api.post(`/projects/${board.project.id}/issues`, d); ops.putIssue(i); onClose(); toast(`${i.key} creada`); });
  };
  return (
    <Dialog onClose={onClose} label="Crear tarea" sticky>
      <form onSubmit={submit}>
        <h2>Crear tarea</h2>
        <Field label="Título"><input autoFocus required maxLength={200} value={d.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Descripción"><textarea rows={4} maxLength={20000} value={d.description} onChange={(e) => set({ description: e.target.value })} /></Field>
        <div className="pair">
          <Field label="Tipo"><select value={d.type} onChange={(e) => set({ type: e.target.value })}><Options of={TYPES} /></select></Field>
          <Field label="Prioridad"><select value={d.priority} onChange={(e) => set({ priority: e.target.value })}><Options of={PRIORITIES} /></select></Field>
          <Field label="Columna"><select value={d.column_id} onChange={(e) => set({ column_id: Number(e.target.value) })}>{board.columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Responsable"><PersonSelect value={d.assignee_id} onChange={(assignee_id) => set({ assignee_id })} /></Field>
          <Field label="Fecha límite"><input type="date" value={d.due_date} onChange={(e) => set({ due_date: e.target.value })} /></Field>
        </div>
        <div className="field"><span>Etiquetas</span><LabelsInput value={d.labels} onChange={(labels) => set({ labels })} suggestions={labelsOf(board)} /></div>
        <div className="actions"><button type="button" className="btn" onClick={onClose}>Cancelar</button><button className="btn primary">Crear tarea</button></div>
      </form>
    </Dialog>
  );
}

const readMe = () => { try { return Number(localStorage.getItem('kanban.yo')) || null; } catch { return null; } };

export function IssueDialog({ board, issue, ops, onClose }) {
  const { act, members, toast, rev } = useStore();
  const [d, setD] = useState(null);
  const [tab, setTab] = useState('comentarios');
  const [comment, setComment] = useState('');
  const [author, setAuthor] = useState(readMe);
  const [deleting, setDeleting] = useState(false);
  const path = `/issues/${issue.id}`;
  const load = () => act(async () => { const x = await api.get(path); setD(x); ops.putIssue(x); });
  useEffect(() => { load(); }, [issue.id, rev]);

  const save = async (patch) => { ops.showIssue(issue.id, patch); await act(() => api.patch(path, patch)); await load(); };
  const apply = (promise) => act(async () => { const x = await promise(); setD(x); ops.putIssue(x); });
  const tick = (id, done) => {
    setD((x) => ({ ...x, checklist: x.checklist.map((k) => (k.id === id ? { ...k, done } : k)) }));
    apply(() => api.patch(`/checklist/${id}`, { done }));
  };
  const pickAuthor = (id) => { setAuthor(id); try { localStorage.setItem('kanban.yo', id ?? ''); } catch { /* sin almacenamiento */ } };
  const send = (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    apply(async () => { const x = await api.post(`${path}/comments`, { body: comment, author_id: members.some((m) => m.id === author) ? author : null }); setComment(''); return x; });
  };
  const steps = d?.checklist ?? [];
  const ready = steps.filter((s) => s.done).length;

  return (
    <Dialog onClose={onClose} label={`${issue.key} ${issue.title}`} className="issue">
      <div className="issue-main">
        <div className="issue-key"><TypeIcon type={issue.type} />{issue.key}</div>
        <CommitInput multiline className="issue-title" rows={1} value={issue.title} required maxLength={200} aria-label="Título" onCommit={(title) => save({ title })} />
        <Field label="Descripción"><CommitInput multiline="long" className="desc" rows={3} maxLength={20000} value={issue.description} placeholder="Agrega contexto, enlaces o criterios para darla por terminada" onCommit={(description) => save({ description })} /></Field>

        <section className="block">
          <h3>Pasos{steps.length > 0 && <span className="muted"> {ready} de {steps.length}</span>}</h3>
          {steps.length > 0 && <div className="progress"><i style={{ width: `${(ready / steps.length) * 100}%` }} /></div>}
          <ul className="steps">
            {steps.map((s) => (
              <li key={s.id} className={s.done ? 'done' : ''}>
                <input type="checkbox" checked={!!s.done} aria-label={s.text} onChange={(e) => tick(s.id, e.target.checked)} />
                <CommitInput value={s.text} required maxLength={300} aria-label="Texto del paso" onCommit={(text) => apply(() => api.patch(`/checklist/${s.id}`, { text }))} />
                <button className="icon-btn" aria-label={`Quitar ${s.text}`} onClick={() => apply(() => api.del(`/checklist/${s.id}`))}><X size={14} /></button>
              </li>
            ))}
          </ul>
          <QuickAdd placeholder="Agregar un paso" button="Agregar" onAdd={(text) => apply(() => api.post(`${path}/checklist`, { text }))} />
        </section>

        <section className="block">
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'comentarios'} onClick={() => setTab('comentarios')}>Comentarios{d?.comments.length ? ` (${d.comments.length})` : ''}</button>
            <button role="tab" aria-selected={tab === 'historial'} onClick={() => setTab('historial')}>Historial</button>
          </div>
          {tab === 'comentarios' ? (
            <>
              <form className="comment-form" onSubmit={send}>
                <textarea rows={2} maxLength={5000} value={comment} placeholder="Escribe un comentario" aria-label="Escribe un comentario" onChange={(e) => setComment(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(e); }} />
                <div><PersonSelect value={members.some((m) => m.id === author) ? author : null} onChange={pickAuthor} empty="Sin firmar" label="Comentar como" /><button className="btn primary small" disabled={!comment.trim()}>Comentar</button></div>
              </form>
              <ul className="feed">
                {d?.comments.map((c) => {
                  const m = members.find((x) => x.id === c.author_id);
                  return (
                    <li key={c.id}><Avatar member={m} size={30} /><div><strong>{m?.name ?? 'Sin firmar'}</strong> <time>{when(c.created_at)}</time><p>{c.body}</p></div>
                      <button className="icon-btn" aria-label="Eliminar comentario" title="Eliminar comentario" onClick={() => act(async () => { await api.del(`/comments/${c.id}`); await load(); })}><Trash2 size={14} /></button></li>
                  );
                })}
              </ul>
            </>
          ) : <ul className="history">{d?.activity.map((a) => <li key={a.id}><time>{when(a.created_at)}</time><span>{a.text}{a.actor && <b className="by">{a.actor}</b>}</span></li>)}</ul>}
        </section>
      </div>

      <aside className="issue-side">
        <Field label="Estado"><select className="status" style={{ '--c': board.columns.find((c) => c.id === issue.column_id)?.color }} value={issue.column_id} onChange={async (e) => { await ops.moveIssue(issue.id, Number(e.target.value), {}); load(); }}>{board.columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Responsable"><PersonSelect value={issue.assignee_id} onChange={(assignee_id) => save({ assignee_id })} /></Field>
        <Field label="Prioridad"><select value={issue.priority} onChange={(e) => save({ priority: e.target.value })}><Options of={PRIORITIES} /></select></Field>
        <Field label="Tipo"><select value={issue.type} onChange={(e) => save({ type: e.target.value })}><Options of={TYPES} /></select></Field>
        <Field label="Fecha límite"><DateField value={issue.due_date} onCommit={(due_date) => save({ due_date })} /></Field>
        <div className="field"><span>Etiquetas</span><LabelsInput value={issue.labels} onChange={(labels) => save({ labels })} suggestions={labelsOf(board)} /></div>
        <p className="muted dates">Creada: {when(issue.created_at)}<br />Actualizada: {when(issue.updated_at)}</p>
        <button className="btn danger-text" onClick={() => setDeleting(true)}><Trash2 size={16} />Eliminar tarea</button>
      </aside>
      {deleting && <Confirm title={`¿Eliminar ${issue.key}?`} body="Se borra la tarea con sus pasos y comentarios. No se puede deshacer." action="Eliminar tarea" onClose={() => setDeleting(false)}
        onYes={() => act(async () => { await api.del(path); onClose(); ops.dropIssue(issue.id); toast(`${issue.key} eliminada`); })} />}
    </Dialog>
  );
}

// Guarda al salir: escribir el año a mano pasa por fechas a medias.
function DateField({ value, onCommit }) {
  const [v, setV] = useState(value ?? '');
  useEffect(() => setV(value ?? ''), [value]);
  return <input type="date" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== (value ?? '') && onCommit(v || null)} />;
}
