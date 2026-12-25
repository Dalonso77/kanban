import { useEffect, useId, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { COLORS, colorFor, initials } from '../lib/meta.js';
import { navigate } from '../lib/router.js';

export function Link({ to, children, ...rest }) {
  return (
    <a href={to} {...rest} onClick={(e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault(); rest.onClick?.(e); navigate(to);
    }}>{children}</a>
  );
}

/** Ventana modal nativa: atrapa el foco y se cierra con Esc. `sticky` ignora el clic fuera. */
export function Dialog({ onClose, label, className = '', sticky, children }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; d.showModal(); if (className === 'issue') d.focus(); return () => d.close(); }, []);
  const close = () => { document.activeElement?.blur(); onClose(); };
  return (
    <dialog ref={ref} tabIndex={-1} aria-label={label} className={`dialog ${className}`}
      onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); close(); } }}
      onMouseDown={(e) => { if (e.target === ref.current && !sticky) close(); }}>
      <div className="dialog-in">
        {children}
        <button type="button" className="icon-btn dialog-x" onClick={close} aria-label="Cerrar"><X size={18} /></button>
      </div>
    </dialog>
  );
}

export function Confirm({ title, body, action, onYes, onClose, children }) {
  return (
    <Dialog onClose={onClose} label={title} className="confirm">
      <h2>{title}</h2>
      {body && <p>{body}</p>}
      {children}
      <div className="actions">
        <button className="btn" onClick={onClose} autoFocus>Cancelar</button>
        <button className="btn danger" onClick={() => { onClose(); onYes(); }}>{action}</button>
      </div>
    </Dialog>
  );
}

/** Menú desplegable en la capa superior, para que ninguna columna lo recorte. */
export function Menu({ label, icon, className = 'icon-btn', children }) {
  const btn = useRef(null);
  const pop = useRef(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const place = (e) => {
    if (e.newState !== 'open') return;
    const r = btn.current.getBoundingClientRect();
    const p = pop.current;
    p.style.top = `${r.bottom + 4}px`;
    p.style.left = '0px';
    requestAnimationFrame(() => {
      const { offsetWidth: w, offsetHeight: h } = p;
      p.style.left = `${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
      if (r.bottom + h + 8 > innerHeight) p.style.top = `${Math.max(8, r.top - h - 4)}px`;
    });
  };
  const hide = () => pop.current?.hidePopover();
  return (
    <>
      <button ref={btn} type="button" className={className} aria-label={label} title={label} popoverTarget={id}>{icon}</button>
      <div ref={pop} id={id} popover="auto" className="menu" onBeforeToggle={place} onToggle={(e) => setOpen(e.newState === 'open')}>
        {open && children(hide)}
      </div>
    </>
  );
}

export function Toast({ toast }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (el.matches(':popover-open')) el.hidePopover();
    if (toast) el.showPopover();
  }, [toast]);
  return <div ref={ref} popover="manual" role="status" className={`toast ${toast?.error ? 'error' : ''}`}>{toast?.text}</div>;
}

export function Avatar({ member, size = 24 }) {
  return (
    <span className={`avatar ${member ? '' : 'none'}`} title={member?.name ?? 'Sin asignar'}
      style={{ '--c': member?.color, width: size, height: size, fontSize: size * 0.42 }}>
      {member ? initials(member.name) : '?'}
    </span>
  );
}

export const Label = ({ text, onRemove }) => (
  <span className="label" style={{ '--c': colorFor(text) }}>
    {text}
    {onRemove && <button type="button" onClick={onRemove} aria-label={`Quitar ${text}`}><X size={12} /></button>}
  </span>
);

export function Swatches({ value, onChange, label = 'Color' }) {
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {COLORS.map(([c, name]) => (
        <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={name} title={name}
          style={{ '--c': c }} onClick={() => onChange(c)}>{value === c && <Check size={14} strokeWidth={3} />}</button>
      ))}
    </div>
  );
}

/** Campo que guarda al salir o con Enter, y deshace si queda vacío siendo obligatorio. */
export function CommitInput({ value, onCommit, required, multiline, ...rest }) {
  const [v, setV] = useState(value);
  const dirty = useRef(false);
  // Un cambio hecho desde otro lado no pisa lo que se está escribiendo.
  useEffect(() => { if (!dirty.current) setV(value); }, [value]);
  const commit = () => {
    if (!dirty.current) return setV(value);
    dirty.current = false;
    const s = v.trim();
    if (required && !s) return setV(value);
    if (s !== value) onCommit(s);
  };
  const Tag = multiline ? 'textarea' : 'input';
  return <Tag {...rest} value={v} onChange={(e) => { dirty.current = true; setV(e.target.value); }} onBlur={commit}
    onKeyDown={(e) => { if (e.key === 'Enter' && multiline !== 'long') { e.preventDefault(); e.target.blur(); } }} />;
}

export function LabelsInput({ value, onChange, suggestions = [] }) {
  const [v, setV] = useState('');
  const id = useId();
  const add = () => {
    const s = v.trim().replace(/,$/, '').slice(0, 30);
    if (s && !value.some((l) => l.toLowerCase() === s.toLowerCase())) onChange([...value, s]);
    setV('');
  };
  return (
    <div className="labels-input">
      {value.map((l) => <Label key={l} text={l} onRemove={() => onChange(value.filter((x) => x !== l))} />)}
      <input list={id} value={v} placeholder={value.length ? 'Otra etiqueta' : 'Agregar etiqueta'} aria-label="Agregar etiqueta"
        onChange={(e) => setV(e.target.value)} onBlur={() => v.trim() && add()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
          if (e.key === 'Backspace' && !v && value.length) onChange(value.slice(0, -1));
        }} />
      <datalist id={id}>{suggestions.filter((s) => !value.includes(s)).map((s) => <option key={s} value={s} />)}</datalist>
    </div>
  );
}

export const Field = ({ label, hint, children }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);

export const Options = ({ of }) => Object.entries(of).map(([k, m]) => <option key={k} value={k}>{m.label}</option>);

export function QuickAdd({ placeholder, onAdd, button }) {
  const [v, setV] = useState('');
  return (
    <form className="quick" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      <button className="btn" disabled={!v.trim()}><Plus size={16} />{button}</button>
    </form>
  );
}
