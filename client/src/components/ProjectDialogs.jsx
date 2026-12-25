import { useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { api } from '../lib/api.js';
import { COLORS, TEMPLATES, plural, suggestKey } from '../lib/meta.js';
import { boardUrl, navigate } from '../lib/router.js';
import { useStore } from '../lib/store.js';
import { ColumnsEditor } from './ColumnsEditor.jsx';
import { CommitInput, Confirm, Dialog, Field, Swatches } from './ui.jsx';

let tmp = 0;
const draft = (cols) => cols.map((c) => ({ ...c, tmp: `t${tmp++}` }));

export function NewProject({ onClose }) {
  const { act, loadProjects, projects } = useStore();
  const [name, setName] = useState('');
  const [key, setKey] = useState(null);
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS[projects.length % COLORS.length][0]);
  const [tpl, setTpl] = useState('basico');
  const [columns, setColumns] = useState(() => draft(TEMPLATES.basico.columns));
  const theKey = key ?? suggestKey(name);

  const submit = (e) => {
    e.preventDefault();
    act(async () => {
      const p = await api.post('/projects', { name, key: theKey, description, color, columns });
      await loadProjects();
      onClose();
      navigate(boardUrl(p.key));
    });
  };
  return (
    <Dialog onClose={onClose} label="Crear proyecto" className="wide" sticky>
      <form onSubmit={submit}>
        <h2>Crear proyecto</h2>
        <div className="pair key-pair">
          <Field label="Nombre"><input autoFocus required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Lanzamiento de la web" /></Field>
          <Field label="Clave" hint={`Las tareas serán ${theKey || 'ABC'}-1, ${theKey || 'ABC'}-2…`}>
            <input required minLength={2} maxLength={8} pattern="[A-Za-z][A-Za-z0-9]{1,7}" title="De 2 a 8 letras o números, empezando por letra" value={theKey} onChange={(e) => setKey(e.target.value.toUpperCase())} />
          </Field>
        </div>
        <Field label="Descripción (opcional)"><input maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <div className="field"><span>Color del tablero</span><Swatches value={color} onChange={setColor} /></div>
        <div className="field">
          <span>Columnas</span>
          <div className="segmented" role="group" aria-label="Plantilla de columnas">
            {Object.entries(TEMPLATES).map(([k, t]) => (
              <button key={k} type="button" aria-pressed={tpl === k} onClick={() => { setTpl(k); setColumns(draft(t.columns)); }}>{t.label}</button>
            ))}
          </div>
          <ColumnsEditor columns={columns}
            onChange={(i, patch) => setColumns((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)))}
            onMove={(a, b) => setColumns((cs) => arrayMove(cs, a, b))}
            onRemove={(i) => setColumns((cs) => cs.filter((_, j) => j !== i))}
            onAdd={(c) => setColumns((cs) => [...cs, ...draft([c])])} />
        </div>
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primary">Crear proyecto</button>
        </div>
      </form>
    </Dialog>
  );
}

export function ProjectSettings({ board, ops, onClose }) {
  const { act, loadProjects, toast } = useStore();
  const { project, columns, issues } = board;
  const [deleting, setDeleting] = useState(false);
  const save = (patch) => act(async () => {
    const p = await api.patch(`/projects/${project.id}`, patch);
    ops.setProject(p);
    await loadProjects();
    if (p.key !== project.key) navigate(boardUrl(p.key), { replace: true });
  });
  return (
    <Dialog onClose={onClose} label="Configurar proyecto" className="wide">
      <h2>Configurar proyecto</h2>
      <p className="muted">Los cambios se guardan solos.</p>
      <div className="pair key-pair">
        <Field label="Nombre"><CommitInput value={project.name} required maxLength={80} onCommit={(name) => save({ name })} /></Field>
        <Field label="Clave"><CommitInput value={project.key} required maxLength={8} onCommit={(key) => save({ key })} /></Field>
      </div>
      <Field label="Descripción"><CommitInput value={project.description} maxLength={1000} onCommit={(description) => save({ description })} /></Field>
      <div className="field"><span>Color del tablero</span><Swatches value={project.color} onChange={(color) => save({ color })} /></div>
      <div className="field">
        <span>Columnas</span>
        <ColumnsEditor columns={columns}
          onChange={(i, patch) => ops.saveColumn(columns[i].id, patch)}
          onMove={(a, b) => ops.reorderColumns(arrayMove(columns, a, b).map((c) => c.id))}
          onRemove={(i) => ops.askRemoveColumn(columns[i])}
          onAdd={ops.addColumn} />
      </div>
      <div className="danger-zone">
        <button className="btn danger-text" onClick={() => setDeleting(true)}>Eliminar proyecto</button>
      </div>
      {deleting && (
        <Confirm title={`¿Eliminar “${project.name}”?`} action="Eliminar proyecto" onClose={() => setDeleting(false)}
          body={`Se borran el tablero y ${plural(issues.length, 'tarea', 'tareas')}, con sus comentarios. No se puede deshacer.`}
          onYes={() => act(async () => {
            await api.del(`/projects/${project.id}`);
            onClose(); navigate('/'); await loadProjects(); toast('Proyecto eliminado');
          })} />
      )}
    </Dialog>
  );
}
