import { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { PRIORITIES } from '../lib/meta.js';
import { useStore } from '../lib/store.js';
import { Due, PriorityIcon, TypeIcon } from './Card.jsx';
import { Avatar, Label } from './ui.jsx';

export function ListView({ board, visible, onOpen, filtered }) {
  const { members } = useStore();
  const [sort, setSort] = useState({ by: 'number', dir: 1 });
  const colIndex = new Map(board.columns.map((c, i) => [c.id, i]));
  const person = (i) => members.find((m) => m.id === i.assignee_id);
  const val = {
    number: (i) => i.number, title: (i) => i.title.toLowerCase(), state: (i) => colIndex.get(i.column_id),
    priority: (i) => PRIORITIES[i.priority].rank, person: (i) => person(i)?.name.toLowerCase() ?? '\uffff', due: (i) => i.due_date ?? '9999',
  }[sort.by];
  const rows = [...visible].sort((a, b) => { const [x, y] = [val(a), val(b)]; return (x < y ? -1 : x > y ? 1 : a.number - b.number) * sort.dir; });
  const Th = ({ by, children }) => (
    <th aria-sort={sort.by === by ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}>
      <button onClick={() => setSort({ by, dir: sort.by === by ? -sort.dir : 1 })}>{children}{sort.by === by && (sort.dir > 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}</button>
    </th>
  );
  if (!rows.length) return <p className="empty-list">{filtered ? 'Ninguna tarea coincide con el filtro.' : 'Este proyecto aún no tiene tareas.'}</p>;
  return (
    <div className="list-wrap">
      <table className="list">
        <thead><tr><Th by="number">Clave</Th><Th by="title">Tarea</Th><Th by="state">Estado</Th><Th by="priority">Prioridad</Th><Th by="person">Responsable</Th><Th by="due">Fecha límite</Th></tr></thead>
        <tbody>
          {rows.map((i) => {
            const c = board.columns[colIndex.get(i.column_id)];
            const m = person(i);
            return (
              <tr key={i.id} onClick={() => onOpen(i)}>
                <td className="nowrap"><TypeIcon type={i.type} /> <span className={`key ${c.is_done ? 'done' : ''}`}>{i.key}</span></td>
                <td className="t"><button className="link" onClick={(e) => { e.stopPropagation(); onOpen(i); }}>{i.title}</button> {i.labels.map((l) => <Label key={l} text={l} />)}</td>
                <td><span className="state" style={{ '--c': c.color }}>{c.name}</span></td>
                <td className="nowrap"><PriorityIcon priority={i.priority} /> {PRIORITIES[i.priority].label}</td>
                <td className="nowrap">{m ? <><Avatar member={m} /> {m.name}</> : <span className="muted">Sin asignar</span>}</td>
                <td className="nowrap"><Due date={i.due_date} done={!!c.is_done} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
