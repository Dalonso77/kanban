import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, Menu as MenuIcon, Moon, Plus, Sun, Users } from 'lucide-react';
import { api } from './lib/api.js';
import { boardUrl, useRoute } from './lib/router.js';
import { Store } from './lib/store.js';
import { BoardPage } from './components/BoardPage.jsx';
import { Home } from './components/Home.jsx';
import { NewProject } from './components/ProjectDialogs.jsx';
import { PeopleDialog } from './components/PeopleDialog.jsx';
import { Link, Toast } from './components/ui.jsx';

const isDark = () => (document.documentElement.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';

export default function App() {
  const route = useRoute();
  const [projects, setProjects] = useState(null);
  const [members, setMembers] = useState([]);
  const [message, setMessage] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [nav, setNav] = useState(false);
  const [rev, setRev] = useState(0);
  const [dark, setDark] = useState(isDark);
  const timer = useRef(0);

  const toast = useCallback((text, error) => {
    clearTimeout(timer.current);
    setMessage({ text, error });
    timer.current = setTimeout(() => setMessage(null), error ? 6000 : 3000);
  }, []);
  /** Ejecuta una acción; si falla avisa y devuelve false. */
  const act = useCallback(async (fn) => {
    try { await fn(); return true; } catch (e) { if (!e.status) console.error(e); toast(e.message, true); return false; }
  }, [toast]);
  const loadProjects = useCallback(() => act(async () => setProjects(await api.get('/projects'))), [act]);
  const loadMembers = useCallback(() => act(async () => setMembers(await api.get('/members'))), [act]);
  useEffect(() => { loadProjects(); loadMembers(); }, []);
  // Los agentes escriben en la misma base: se consulta su versión y se recarga solo si cambió.
  useEffect(() => {
    let last;
    const id = setInterval(async () => {
      if (document.hidden) return;
      try {
        const v = await api.get('/version');
        if (last !== undefined && v !== last) { loadProjects(); loadMembers(); setRev((r) => r + 1); }
        last = v;
      } catch { /* se reintenta en la próxima vuelta */ }
    }, 3000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => setNav(false), [route.key, route.view]);

  const store = useMemo(() => ({ projects: projects ?? [], members, rev, toast, act, loadProjects, loadMembers, bump: () => setRev((r) => r + 1) }), [projects, members, rev]);
  const flip = () => {
    const t = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('kanban.tema', t); } catch { /* sin almacenamiento */ }
    setDark(!dark);
  };

  return (
    <Store value={store}>
      <div className={`app ${nav ? 'nav-open' : ''}`}>
        <button className="icon-btn nav-toggle" onClick={() => setNav(!nav)} aria-label="Menú de proyectos" aria-expanded={nav}><MenuIcon size={20} /></button>
        <aside className="sidebar">
          <Link to="/" className="nav-item" aria-current={!route.key ? 'page' : undefined}><LayoutGrid size={18} />Todos los proyectos</Link>
          <nav aria-label="Proyectos">
            {projects?.map((p) => (
              <Link key={p.id} to={boardUrl(p.key)} className="nav-item" aria-current={route.key === p.key ? 'page' : undefined} style={{ '--accent': p.color }}>
                <i className="chip" /><span>{p.name}</span>
              </Link>
            ))}
            <button className="nav-item" onClick={() => setDialog('project')}><Plus size={18} />Crear proyecto</button>
          </nav>
          <div className="side-foot">
            <button className="nav-item" onClick={() => setDialog('people')}><Users size={18} />Personas</button>
            <button className="nav-item" onClick={flip}>{dark ? <Sun size={18} /> : <Moon size={18} />}{dark ? 'Tema claro' : 'Tema oscuro'}</button>
          </div>
        </aside>
        {nav && <div className="scrim" onClick={() => setNav(false)} />}
        {route.key
          ? <BoardPage key={projects?.find((p) => p.key === route.key)?.id ?? route.key} projectKey={route.key} view={route.view} issueNumber={route.issue} />
          : projects && <Home projects={projects} onNew={() => setDialog('project')} />}
      </div>
      {dialog === 'project' && <NewProject onClose={() => setDialog(null)} />}
      {dialog === 'people' && <PeopleDialog onClose={() => setDialog(null)} />}
      <Toast toast={message} />
    </Store>
  );
}
