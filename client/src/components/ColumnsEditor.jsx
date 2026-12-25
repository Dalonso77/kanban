import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { COLORS } from '../lib/meta.js';
import { CommitInput, Menu, Swatches } from './ui.jsx';

/** Lista de columnas editable. La usan la creación del proyecto y su configuración. */
export function ColumnsEditor({ columns, onChange, onMove, onRemove, onAdd }) {
  return (
    <div className="cols-editor">
      <div className="cols-head" aria-hidden="true"><span>Columna</span><span>Límite</span><span>Final</span></div>
      {columns.map((c, i) => (
        <div className="cols-row" key={c.id ?? c.tmp}>
          <Menu label={`Color de ${c.name}`} className="dot-btn" icon={<i style={{ background: c.color }} />}>
            {(hide) => <Swatches value={c.color} onChange={(color) => { onChange(i, { color }); hide(); }} />}
          </Menu>
          <CommitInput value={c.name} required maxLength={40} aria-label={`Nombre de la columna ${i + 1}`} onCommit={(name) => onChange(i, { name })} />
          <CommitInput value={c.wip_limit ? String(c.wip_limit) : ''} inputMode="numeric" placeholder="Sin" aria-label={`Límite de tareas en ${c.name}`} title="Máximo de tareas recomendado"
            onCommit={(v) => onChange(i, { wip_limit: Math.min(999, parseInt(v, 10) || 0) || null })} />
          <input type="checkbox" checked={!!c.is_done} aria-label={`${c.name} cuenta como terminado`} title="Las tareas en esta columna cuentan como terminadas"
            onChange={(e) => onChange(i, { is_done: e.target.checked ? 1 : 0 })} />
          <div className="row-tools">
            <button type="button" className="icon-btn" disabled={i === 0} onClick={() => onMove(i, i - 1)} aria-label={`Subir ${c.name}`}><ArrowUp size={16} /></button>
            <button type="button" className="icon-btn" disabled={i === columns.length - 1} onClick={() => onMove(i, i + 1)} aria-label={`Bajar ${c.name}`}><ArrowDown size={16} /></button>
            <button type="button" className="icon-btn" disabled={columns.length === 1} onClick={() => onRemove(i)} aria-label={`Eliminar ${c.name}`}><Trash2 size={16} /></button>
          </div>
        </div>
      ))}
      <button type="button" className="btn ghost" disabled={columns.length >= 20}
        onClick={() => onAdd({ name: `Columna ${columns.length + 1}`, color: COLORS[columns.length % COLORS.length][0], wip_limit: null, is_done: 0 })}>
        <Plus size={16} />Agregar columna
      </button>
    </div>
  );
}
