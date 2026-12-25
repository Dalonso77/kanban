import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, closestCorners, getFirstCollision, pointerWithin, rectIntersection, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowLeft, ArrowRight, CircleCheck, Ellipsis, Plus, Trash2 } from 'lucide-react';
import { COLORS } from '../lib/meta.js';
import { Card, CardBody } from './Card.jsx';
import { CommitInput, Menu, Swatches } from './ui.jsx';

const num = (id) => Number(String(id).slice(2));
const isCol = (id) => String(id).startsWith('c-');

/** Con teclado: izquierda y derecha saltan a la columna vecina; arriba y abajo, a la tarea vecina. */
function keyboardCoordinates(event, args) {
  const { active, collisionRect, droppableRects } = args.context;
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.code];
  if (!step || !collisionRect || isCol(active)) return sortableKeyboardCoordinates(event, args);
  event.preventDefault();
  const cols = [...droppableRects].filter(([id]) => isCol(id)).map(([, r]) => r).sort((a, b) => a.left - b.left);
  const mid = collisionRect.left + collisionRect.width / 2;
  const next = cols[cols.findIndex((r) => mid >= r.left && mid <= r.right) + step];
  return next && { x: next.left + 8, y: Math.min(collisionRect.top, next.bottom - 30) };
}

function ColumnHeader({ column, total, shown, handle, index, count, ops, order }) {
  const { wip_limit: limit } = column;
  const over = limit && total > limit;
  return (
    <header className="col-head">
      <div className={`gauge ${over ? 'over' : ''}`} aria-hidden="true"><i style={{ width: limit ? `${Math.min(100, (total / limit) * 100)}%` : '100%' }} /></div>
      <div className="col-title">
        <h2 {...handle} title="Arrastra para mover la columna">{column.name}{!!column.is_done && <CircleCheck size={16} className="ok" aria-label="Columna final" />}</h2>
        <span className={`count ${over ? 'over' : ''}`} title={over ? 'La columna supera su límite' : limit ? 'Tareas y límite de la columna' : 'Tareas'}>
          {shown !== total && `${shown} de `}{total}{limit ? ` / ${limit}` : ''}
        </span>
        <Menu label={`Opciones de ${column.name}`} icon={<Ellipsis size={18} />}>
          {(hide) => (
            <div className="menu-in">
              <label className="field"><span>Nombre</span><CommitInput value={column.name} required maxLength={40} onCommit={(name) => ops.saveColumn(column.id, { name })} /></label>
              <label className="field"><span>Límite de tareas</span><CommitInput value={limit ? String(limit) : ''} placeholder="Sin límite" inputMode="numeric" onCommit={(v) => ops.saveColumn(column.id, { wip_limit: Math.min(999, parseInt(v, 10) || 0) || null })} /></label>
              <Swatches value={column.color} onChange={(color) => ops.saveColumn(column.id, { color })} />
              <label className="check"><input type="checkbox" checked={!!column.is_done} onChange={(e) => ops.saveColumn(column.id, { is_done: e.target.checked ? 1 : 0 })} />Cuenta como terminado</label>
              <hr />
              <button className="menu-item" disabled={!index} onClick={() => { hide(); ops.reorderColumns(arrayMove(order, index, index - 1)); }}><ArrowLeft size={16} />Mover a la izquierda</button>
              <button className="menu-item" disabled={index === count - 1} onClick={() => { hide(); ops.reorderColumns(arrayMove(order, index, index + 1)); }}><ArrowRight size={16} />Mover a la derecha</button>
              <button className="menu-item danger-text" disabled={count === 1} onClick={() => { hide(); ops.askRemoveColumn(column); }}><Trash2 size={16} />Eliminar columna</button>
            </div>
          )}
        </Menu>
      </div>
    </header>
  );
}

function AddCard({ column, onAdd }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState('');
  const add = () => { if (v.trim()) { onAdd(column.id, v.trim()); setV(''); } };
  if (!open) return <button className="add-card" onClick={() => setOpen(true)}><Plus size={16} />Agregar tarea</button>;
  return (
    <form className="add-form" onSubmit={(e) => { e.preventDefault(); add(); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && !v.trim()) setOpen(false); }}>
      <textarea autoFocus rows={2} maxLength={200} value={v} placeholder="¿Qué hay que hacer?" aria-label={`Nueva tarea en ${column.name}`} onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); add(); }
          if (e.key === 'Escape') { setV(''); setOpen(false); }
        }} />
      <div><button className="btn primary small" disabled={!v.trim()}>Agregar</button><button type="button" className="btn ghost small" onClick={() => { setV(''); setOpen(false); }}>Cancelar</button></div>
    </form>
  );
}

function Column({ column, ids, byId, onOpen, onAdd, filtered, ...head }) {
  const s = useSortable({ id: `c-${column.id}`, data: { type: 'column' } });
  return (
    <section ref={s.setNodeRef} className={`column ${s.isDragging ? 'ghosted' : ''}`} aria-label={column.name}
      style={{ '--col': column.color, transform: CSS.Translate.toString(s.transform), transition: s.transition }}>
      <ColumnHeader column={column} shown={ids.length} handle={{ ...s.attributes, ...s.listeners, role: undefined }} {...head} />
      <div className="cards">
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids.map((id) => byId.has(num(id)) && <Card key={id} issue={byId.get(num(id))} done={!!column.is_done} onOpen={onOpen} />)}
        </SortableContext>
        {!ids.length && <p className="empty-col">{filtered && head.total ? 'Ninguna tarea coincide con el filtro.' : 'Arrastra una tarea aquí o agrega una nueva.'}</p>}
      </div>
      <AddCard column={column} onAdd={onAdd} />
    </section>
  );
}

export function Board({ board, visible, filtered, ops, onOpen, dragging }) {
  const { columns, issues } = board;
  const byId = useMemo(() => new Map(issues.map((i) => [i.id, i])), [issues]);
  const base = useMemo(() => Object.fromEntries(columns.map((c) => [`c-${c.id}`, visible.filter((i) => i.column_id === c.id).map((i) => `i-${i.id}`)])), [columns, visible]);
  const [active, setActive] = useState(null);
  const [draft, setDraft] = useState(null);
  const lists = draft ?? base;
  const order = columns.map((c) => c.id);
  const lastOver = useRef(null);
  const justMoved = useRef(false);
  useEffect(() => { const r = requestAnimationFrame(() => { justMoved.current = false; }); return () => cancelAnimationFrame(r); }, [draft]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates, keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] } }),
  );
  const homeOf = (id, l) => (isCol(id) ? id : Object.keys(l).find((k) => l[k].includes(id)));

  const collide = useCallback((args) => {
    if (isCol(args.active.id)) return closestCorners({ ...args, droppableContainers: args.droppableContainers.filter((c) => isCol(c.id)) });
    const hits = args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);
    let over = getFirstCollision(hits.length ? hits : rectIntersection(args), 'id');
    if (over != null) {
      if (isCol(over) && lists[over]?.length) {
        over = closestCenter({ ...args, droppableContainers: args.droppableContainers.filter((c) => lists[over].includes(c.id)) })[0]?.id ?? over;
      }
      lastOver.current = over;
      return [{ id: over }];
    }
    if (justMoved.current) lastOver.current = args.active.id;
    return lastOver.current ? [{ id: lastOver.current }] : [];
  }, [lists]);

  const start = ({ active: a }) => { dragging.current = true; setActive(a.id); if (!isCol(a.id)) setDraft(base); };
  const over = ({ active: a, over: o }) => {
    if (!o || isCol(a.id)) return;
    const from = homeOf(a.id, lists);
    const to = homeOf(o.id, lists);
    if (!from || !to || from === to) return;
    justMoved.current = true;
    const below = !isCol(o.id) && a.rect.current.translated && a.rect.current.translated.top > o.rect.top + o.rect.height / 2;
    const at = isCol(o.id) ? lists[to].length : lists[to].indexOf(o.id) + (below ? 1 : 0);
    setDraft({ ...lists, [from]: lists[from].filter((x) => x !== a.id), [to]: lists[to].toSpliced(at, 0, a.id) });
  };
  const reset = () => { dragging.current = false; setActive(null); setDraft(null); lastOver.current = null; };
  const end = ({ active: a, over: o }) => {
    if (o && isCol(a.id)) {
      const [x, y] = [order.indexOf(num(a.id)), order.indexOf(num(o.id))];
      if (x !== y && y >= 0) ops.reorderColumns(arrayMove(order, x, y));
    } else if (o) {
      const home = homeOf(a.id, lists);
      let l = lists[home];
      if (!isCol(o.id) && l.includes(o.id)) l = arrayMove(l, l.indexOf(a.id), l.indexOf(o.id));
      const at = l.indexOf(a.id);
      if (l.join() !== base[home].join()) {
        ops.moveIssue(num(a.id), num(home), { beforeId: l[at + 1] ? num(l[at + 1]) : null, afterId: l[at - 1] ? num(l[at - 1]) : null });
      }
    }
    reset();
  };
  const activeIssue = active && !isCol(active) && byId.get(num(active));
  const activeCol = active && isCol(active) && columns.find((c) => c.id === num(active));

  return (
    <DndContext sensors={sensors} collisionDetection={collide} onDragStart={start} onDragOver={over} onDragEnd={end} onDragCancel={reset}
      accessibility={{ screenReaderInstructions: { draggable: 'Pulsa espacio para levantar, las flechas para mover y espacio para soltar. Esc cancela.' } }}>
      <div className="board">
        <SortableContext items={order.map((id) => `c-${id}`)} strategy={horizontalListSortingStrategy}>
          {columns.map((c, i) => (
            <Column key={c.id} column={c} ids={lists[`c-${c.id}`] ?? []} byId={byId} total={issues.filter((x) => x.column_id === c.id).length}
              index={i} count={columns.length} order={order} ops={ops} onOpen={onOpen} onAdd={ops.quickAdd} filtered={filtered} />
          ))}
        </SortableContext>
        <button className="add-col" onClick={() => ops.addColumn({ name: `Columna ${columns.length + 1}`, color: COLORS[columns.length % COLORS.length][0] })} disabled={columns.length >= 20}><Plus size={16} />Agregar columna</button>
      </div>
      <DragOverlay>
        {activeIssue && <div className="card lifted"><CardBody issue={activeIssue} /></div>}
        {activeCol && <div className="column lifted" style={{ '--col': activeCol.color }}><header className="col-head"><div className="gauge"><i style={{ width: '100%' }} /></div><div className="col-title"><h2>{activeCol.name}</h2></div></header></div>}
      </DragOverlay>
    </DndContext>
  );
}
