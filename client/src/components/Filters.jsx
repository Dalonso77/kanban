import { useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { PRIORITIES, TYPES } from '../lib/meta.js';
import { useStore } from '../lib/store.js';
import { Avatar, Options } from './ui.jsx';

export const NO_FILTER = { q: '', people: [], type: '', priority: '', label: '' };
export const isFiltered = (f) => !!(f.q || f.people.length || f.type || f.priority || f.label);

export function Filters({ board, value: f, onChange }) {
  const { members } = useStore();
  const search = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.target.closest?.('input, textarea, select') || document.querySelector('dialog[open]')) return;
      e.preventDefault(); search.current.focus();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  const set = (p) => onChange({ ...f, ...p });
  const used = new Set(board.issues.map((i) => i.assignee_id ?? 0));
  const people = [...members.filter((m) => used.has(m.id)), ...(used.has(0) && used.size > 1 ? [{ id: 0 }] : [])];
  const labels = [...new Set(board.issues.flatMap((i) => i.labels))].sort((a, b) => a.localeCompare(b));
  return (
    <div className="filters">
      <div className="search"><Search size={16} /><input ref={search} type="search" value={f.q} placeholder="Buscar en el tablero" aria-label="Buscar en el tablero" title="Atajo: /" onChange={(e) => set({ q: e.target.value })} onKeyDown={(e) => e.key === 'Escape' && set({ q: '' })} /></div>
      {people.length > 0 && (
        <div className="faces">{people.map((m) => {
          const on = f.people.includes(m.id);
          return <button key={m.id} aria-pressed={on} aria-label={m.name ?? 'Sin asignar'} onClick={() => set({ people: on ? f.people.filter((x) => x !== m.id) : [...f.people, m.id] })}><Avatar member={m.id ? m : null} size={30} /></button>;
        })}</div>
      )}
      <select aria-label="Filtrar por tipo" className={f.type && 'on'} value={f.type} onChange={(e) => set({ type: e.target.value })}><option value="">Tipo</option><Options of={TYPES} /></select>
      <select aria-label="Filtrar por prioridad" className={f.priority && 'on'} value={f.priority} onChange={(e) => set({ priority: e.target.value })}><option value="">Prioridad</option><Options of={PRIORITIES} /></select>
      {labels.length > 0 && <select aria-label="Filtrar por etiqueta" className={f.label && 'on'} value={f.label} onChange={(e) => set({ label: e.target.value })}><option value="">Etiqueta</option>{labels.map((l) => <option key={l}>{l}</option>)}</select>}
      {isFiltered(f) && <button className="btn ghost small" onClick={() => onChange(NO_FILTER)}><X size={14} />Quitar filtros</button>}
    </div>
  );
}
