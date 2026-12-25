import { Plus } from 'lucide-react';
import { plural } from '../lib/meta.js';
import { boardUrl } from '../lib/router.js';
import { Link } from './ui.jsx';

export function Home({ projects, onNew }) {
  if (!projects.length) {
    return (
      <main className="page notice">
        <div className="mini" aria-hidden="true"><i /><i /><i /></div>
        <h1>Crea tu primer tablero</h1>
        <p>Cada proyecto tiene su tablero, con las columnas que tú definas. Puedes partir de una plantilla y cambiarla cuando quieras.</p>
        <button className="btn primary" onClick={onNew}><Plus size={16} />Crear proyecto</button>
      </main>
    );
  }
  return (
    <main className="page">
      <header className="page-head"><div className="title-row"><h1>Proyectos</h1><span className="push" /><button className="btn primary" onClick={onNew}><Plus size={16} />Crear proyecto</button></div></header>
      <ul className="projects">
        {projects.map((p) => {
          const total = p.columns.reduce((s, c) => s + c.count, 0);
          const done = p.columns.reduce((s, c) => s + (c.is_done ? c.count : 0), 0);
          return (
            <li key={p.id} style={{ '--accent': p.color }}>
              <Link to={boardUrl(p.key)}>
                <span className="badge">{p.key}</span>
                <span className="p-name"><strong>{p.name}</strong>{p.description && <span className="muted">{p.description}</span>}</span>
                <span className="p-stats">
                  <span>{total ? `${plural(total, 'tarea', 'tareas')}, ${plural(done, 'terminada', 'terminadas')}` : 'Sin tareas todavía'}</span>
                  <span className="spread">{p.columns.filter((c) => c.count).map((c) => <i key={c.id} title={`${c.name}: ${c.count}`} style={{ flexGrow: c.count, background: c.color }} />)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
