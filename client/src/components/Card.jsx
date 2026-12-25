import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CalendarDays, ListChecks, MessageSquare } from 'lucide-react';
import { PRIORITIES, TYPES, dueInfo } from '../lib/meta.js';
import { useStore } from '../lib/store.js';
import { Avatar, Label } from './ui.jsx';

export function TypeIcon({ type, size = 16 }) {
  const { icon: I, color, label } = TYPES[type];
  return <I size={size} style={{ '--c': color }} className="tone" aria-label={label}><title>{label}</title></I>;
}
export function PriorityIcon({ priority, size = 18 }) {
  const { icon: I, color, label } = PRIORITIES[priority];
  return <I size={size} strokeWidth={2.6} style={{ '--c': color }} className="tone" aria-label={`Prioridad ${label.toLowerCase()}`}><title>{`Prioridad ${label.toLowerCase()}`}</title></I>;
}
export function Due({ date, done }) {
  const d = dueInfo(date, done);
  return d && <span className={`meta due ${d.state}`} title={d.state === 'late' ? 'Vencida' : 'Fecha límite'}><CalendarDays size={14} />{d.text}</span>;
}

export function CardBody({ issue, done }) {
  const { members } = useStore();
  const person = members.find((m) => m.id === issue.assignee_id);
  return (
    <>
      {issue.labels.length > 0 && <div className="labels">{issue.labels.map((l) => <Label key={l} text={l} />)}</div>}
      <p className="card-title">{issue.title}</p>
      <div className="card-foot">
        <div className="facts">
        <TypeIcon type={issue.type} />
        <span className={`key ${done ? 'done' : ''}`}>{issue.key}</span>
        <Due date={issue.due_date} done={done} />
        {issue.check_total > 0 && <span className={`meta ${issue.check_done === issue.check_total ? 'full' : ''}`} title="Pasos terminados"><ListChecks size={14} />{issue.check_done}/{issue.check_total}</span>}
        {issue.comment_count > 0 && <span className="meta" title="Comentarios"><MessageSquare size={14} />{issue.comment_count}</span>}
        </div>
        <PriorityIcon priority={issue.priority} />
        {person && <Avatar member={person} />}
      </div>
    </>
  );
}

export function Card({ issue, done, onOpen }) {
  const s = useSortable({ id: `i-${issue.id}`, data: { type: 'issue' } });
  return (
    <div ref={s.setNodeRef} className={`card ${s.isDragging ? 'ghosted' : ''}`} data-key={issue.key}
      style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }}
      {...s.attributes} {...s.listeners} aria-roledescription="tarea que se puede mover"
      onClick={() => onOpen(issue)}
      onKeyDown={(e) => { if (e.key === 'Enter') onOpen(issue); else s.listeners.onKeyDown?.(e); }}>
      <CardBody issue={issue} done={done} />
    </div>
  );
}
