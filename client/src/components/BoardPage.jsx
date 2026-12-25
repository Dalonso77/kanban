import { useCallback, useEffect, useRef, useState } from 'react';
import { Columns3, List, Plus, Settings2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { matches, plural } from '../lib/meta.js';
import { boardUrl, navigate } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { Board } from './Board.jsx';
import { Filters, NO_FILTER, isFiltered } from './Filters.jsx';
import { IssueDialog, NewIssue } from './IssueDialogs.jsx';
import { ListView } from './ListView.jsx';
import { ProjectSettings } from './ProjectDialogs.jsx';
import { Confirm, Field, Link } from './ui.jsx';

/** Misma regla que usa el servidor para ubicar la tarea, aplicada de inmediato en pantalla. */
function place(issues, id, columnId, { beforeId, afterId }) {
  const it = issues.find((i) => i.id === id);
  const rest = issues.filter((i) => i.id !== id);
  const col = rest.filter((i) => i.column_id === columnId);
  let at = col.findIndex((i) => i.id === beforeId);
  if (at < 0) at = col.findIndex((i) => i.id === afterId) + 1 || col.length;
  col.splice(at, 0, { ...it, column_id: columnId });
  return [...rest.filter((i) => i.column_id !== columnId), ...col];
}

export function BoardPage({ projectKey, view, issueNumber }) {
  const { act, loadProjects, rev, toast } = useStore();
  const [board, setBoard] = useState(null);
  const [missing, setMissing] = useState(false);
  const [filter, setFilter] = useState(NO_FILTER);
  const [open, setOpen] = useState(null); // 'new' | 'settings'
  const [removing, setRemoving] = useState(null);
  const [target, setTarget] = useState(null);
  const dragging = useRef(false);
  const writes = useRef(0);

  const load = useCallback(() => act(async () => {
    const n = writes.current; // si algo se movió mientras llegaba la respuesta, ya es vieja
    try { const b = await api.get(`/projects/by-key/${projectKey}`); if (!dragging.current && n === writes.current) setBoard(b); } catch (e) {
      if (e.status === 404) setMissing(true); else throw e;
    }
  }), [projectKey]);
  useEffect(() => { load(); }, [load, rev]);
  useEffect(() => {
    const onFocus = () => { if (!dragging.current) load(); };
    addEventListener('focus', onFocus);
    return () => removeEventListener('focus', onFocus);
  }, [load]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 'c' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select') || document.querySelector('dialog[open], .menu:popover-open')) return;
      e.preventDefault(); setOpen('new');
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { document.title = board ? `${board.project.name} | Kanban` : 'Kanban'; return () => { document.title = 'Kanban'; }; }, [board?.project.name]);

  if (missing) return <div className="notice"><h1>No existe el proyecto {projectKey}</h1><p>Puede que lo hayan eliminado o que su clave haya cambiado.</p><Link className="btn primary" to="/">Ver proyectos</Link></div>;
  if (!board) return null;

  const { project, columns, issues } = board;
  const patch = (fn) => setBoard((b) => ({ ...b, ...fn(b) }));
  const guard = async (fn) => { writes.current++; if (!(await act(fn))) load(); loadProjects(); };
  const ops = {
    setProject: (p) => patch(() => ({ project: p })),
    putIssue: (i) => { patch((b) => ({ issues: b.issues.some((x) => x.id === i.id) ? b.issues.map((x) => (x.id === i.id ? { ...x, ...i } : x)) : [...b.issues, i] })); loadProjects(); },
    showIssue: (id, p) => patch((b) => ({ issues: b.issues.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
    dropIssue: (id) => { patch((b) => ({ issues: b.issues.filter((i) => i.id !== id) })); loadProjects(); },
    quickAdd: (column_id, title) => guard(async () => {
      const i = await api.post(`/projects/${project.id}/issues`, { title, column_id });
      patch((b) => ({ issues: [...b.issues, i] }));
      if (!matches(i, filter)) toast(`${i.key} creada. El filtro activo la oculta.`);
    }),
    moveIssue: (id, columnId, where) => {
      patch((b) => ({ issues: place(b.issues, id, columnId, where) }));
      return guard(() => api.post(`/issues/${id}/move`, { column_id: columnId, ...where }));
    },
    addColumn: (c) => guard(async () => { const x = await api.post(`/projects/${project.id}/columns`, c); patch((b) => ({ columns: [...b.columns, x] })); }),
    saveColumn: (id, p) => {
      patch((b) => ({ columns: b.columns.map((c) => (c.id === id ? { ...c, ...p } : c)) }));
      return guard(() => api.patch(`/columns/${id}`, p));
    },
    reorderColumns: (ids) => {
      patch((b) => ({ columns: ids.map((id) => b.columns.find((c) => c.id === id)) }));
      return guard(() => api.put(`/projects/${project.id}/columns/order`, { ids }));
    },
    askRemoveColumn: (c) => { setTarget(columns.find((x) => x.id !== c.id).id); setRemoving(c); },
  };
  const visible = issues.filter((i) => matches(i, filter));
  const filtered = isFiltered(filter);
  const current = issueNumber && issues.find((i) => i.number === issueNumber);
  const openIssue = (i) => navigate(boardUrl(project.key, view, i.number));
  const inRemoving = removing ? issues.filter((i) => i.column_id === removing.id).length : 0;

  return (
    <main className="page board-page" style={{ '--accent': project.color }}>
      <header className="page-head">
        <div className="title-row">
          <h1>{project.name}</h1>
          <nav className="segmented" aria-label="Vista">
            <Link to={boardUrl(project.key)} aria-current={view === 'tablero' ? 'page' : undefined}><Columns3 size={16} />Tablero</Link>
            <Link to={boardUrl(project.key, 'lista')} aria-current={view === 'lista' ? 'page' : undefined}><List size={16} />Lista</Link>
          </nav>
          <span className="push" />
          <button className="btn" onClick={() => setOpen('settings')}><Settings2 size={16} />Configurar</button>
          <button className="btn primary" onClick={() => setOpen('new')} title="Atajo: C"><Plus size={16} />Crear tarea</button>
        </div>
        <Filters board={board} value={filter} onChange={setFilter} />
      </header>
      {view === 'lista'
        ? <ListView board={board} visible={visible} onOpen={openIssue} filtered={filtered} />
        : <Board board={board} visible={visible} filtered={filtered} ops={ops} onOpen={openIssue} dragging={dragging} />}

      {open === 'new' && <NewIssue board={board} ops={ops} onClose={() => setOpen(null)} />}
      {open === 'settings' && <ProjectSettings board={board} ops={ops} onClose={() => setOpen(null)} />}
      {current && <IssueDialog key={current.id} board={board} issue={current} ops={ops} onClose={() => navigate(boardUrl(project.key, view))} />}
      {removing && (
        <Confirm title={`¿Eliminar la columna “${removing.name}”?`} action="Eliminar columna" onClose={() => setRemoving(null)}
          body={inRemoving ? `Tiene ${plural(inRemoving, 'tarea', 'tareas')}. Elige a dónde pasan:` : 'La columna está vacía, no se pierde ninguna tarea.'}
          onYes={() => guard(async () => { await api.del(`/columns/${removing.id}${inRemoving ? `?moveTo=${target}` : ''}`); await load(); })}>
          {inRemoving > 0 && <Field label="Pasar las tareas a"><select value={target} onChange={(e) => setTarget(Number(e.target.value))}>{columns.filter((c) => c.id !== removing.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
        </Confirm>
      )}
    </main>
  );
}
