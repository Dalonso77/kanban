import { useSyncExternalStore } from 'react';

const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
window.addEventListener('popstate', emit);

export function navigate(to, { replace } = {}) {
  if (to === location.pathname + location.search) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', to);
  emit();
}
// /                      proyectos
// /tablero/CLAVE         tablero (…/lista para la lista, ?tarea=12 abre una tarea)
export function useRoute() {
  const url = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => location.pathname + location.search);
  const [path, search] = url.split('?');
  const [section, key, view] = path.split('/').filter(Boolean);
  return {
    key: section === 'tablero' ? key?.toUpperCase() : undefined,
    view: view === 'lista' ? 'lista' : 'tablero',
    issue: Number(new URLSearchParams(search).get('tarea')) || null,
  };
}
export const boardUrl = (key, view, issue) =>
  `/tablero/${key}${view === 'lista' ? '/lista' : ''}${issue ? `?tarea=${issue}` : ''}`;

