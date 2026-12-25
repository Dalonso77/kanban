import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { colorFor } from '../lib/meta.js';
import { useStore } from '../lib/store.js';
import { Avatar, CommitInput, Confirm, Dialog, QuickAdd } from './ui.jsx';

export function PeopleDialog({ onClose }) {
  const { members, loadMembers, act, bump } = useStore();
  const [gone, setGone] = useState(null);
  return (
    <Dialog onClose={onClose} label="Personas">
      <h2>Personas</h2>
      <p className="muted">A quién puedes asignar tareas en cualquier proyecto.</p>
      <ul className="people">
        {members.map((m) => (
          <li key={m.id}>
            <Avatar member={m} size={30} />
            <CommitInput value={m.name} required maxLength={60} aria-label="Nombre" onCommit={(name) => act(async () => { await api.patch(`/members/${m.id}`, { name }); await loadMembers(); })} />
            <button className="icon-btn" aria-label={`Eliminar a ${m.name}`} onClick={() => setGone(m)}><Trash2 size={16} /></button>
          </li>
        ))}
      </ul>
      <QuickAdd placeholder="Nombre de la persona" button="Agregar" onAdd={(name) => act(async () => { await api.post('/members', { name, color: colorFor(name) }); await loadMembers(); })} />
      {gone && <Confirm title={`¿Eliminar a ${gone.name}?`} body="Sus tareas quedan sin asignar." action="Eliminar persona" onClose={() => setGone(null)}
        onYes={() => act(async () => { await api.del(`/members/${gone.id}`); await loadMembers(); bump(); })} />}
    </Dialog>
  );
}
