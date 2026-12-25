import { Bookmark, Bug, ChevronDown, ChevronUp, ChevronsUp, Equal, SquareCheck, TrendingUp } from 'lucide-react';

export const TYPES = {
  tarea: { label: 'Tarea', icon: SquareCheck, color: '#2f63c9' },
  historia: { label: 'Historia', icon: Bookmark, color: '#2e7d4f' },
  error: { label: 'Error', icon: Bug, color: '#c23b2e' },
  mejora: { label: 'Mejora', icon: TrendingUp, color: '#8650b3' },
};
export const PRIORITIES = {
  urgente: { label: 'Urgente', icon: ChevronsUp, color: '#c23b2e', rank: 0 },
  alta: { label: 'Alta', icon: ChevronUp, color: '#c96a14', rank: 1 },
  media: { label: 'Media', icon: Equal, color: '#a08212', rank: 2 },
  baja: { label: 'Baja', icon: ChevronDown, color: '#3d7ea6', rank: 3 },
};

// Todos admiten texto blanco encima con buen contraste.
export const COLORS = [
  ['#0f6e84', 'Petróleo'], ['#2f55c4', 'Cobalto'], ['#6b48b0', 'Violeta'], ['#96356f', 'Ciruela'],
  ['#b23a30', 'Ladrillo'], ['#8a5a00', 'Ocre'], ['#2c7044', 'Bosque'], ['#4b5a66', 'Grafito'],
];

const col = (name, color, extra) => ({ name, color, wip_limit: null, is_done: 0, ...extra });
export const TEMPLATES = {
  basico: { label: 'Básico', columns: [col('Por hacer', '#4b5a66'), col('En curso', '#2f55c4'), col('Hecho', '#2c7044', { is_done: 1 })] },
  software: { label: 'Software', columns: [col('Pendientes', '#4b5a66'), col('Por hacer', '#0f6e84'), col('En curso', '#2f55c4', { wip_limit: 5 }), col('En revisión', '#6b48b0', { wip_limit: 3 }), col('Hecho', '#2c7044', { is_done: 1 })] },
  ventas: { label: 'Ventas', columns: [col('Prospecto', '#4b5a66'), col('Contactado', '#0f6e84'), col('Cita agendada', '#2f55c4'), col('Negociación', '#8a5a00'), col('Cerrado', '#2c7044', { is_done: 1 })] },
  contenido: { label: 'Contenido', columns: [col('Ideas', '#4b5a66'), col('En producción', '#2f55c4'), col('Por aprobar', '#8a5a00'), col('Publicado', '#2c7044', { is_done: 1 })] },
};

const pad = (n) => String(n).padStart(2, '0');
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const dayMs = 864e5;
export function dueInfo(date, done) {
  if (!date) return null;
  const [y, m, d] = date.split('-').map(Number);
  const [ty, tm, td] = today().split('-').map(Number);
  const diff = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / dayMs);
  const text = diff === 0 ? 'Hoy' : diff === 1 ? 'Mañana' : diff === -1 ? 'Ayer'
    : new Date(y, m - 1, d).toLocaleDateString('es', { day: 'numeric', month: 'short', ...(y !== ty && { year: 'numeric' }) });
  return { text, state: done ? 'done' : diff < 0 ? 'late' : diff <= 2 ? 'soon' : '' };
}
export const when = (iso) => new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const initials = (name) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const colorFor = (text) => {
  let h = 0;
  for (const c of text.toLowerCase()) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return COLORS[h % COLORS.length][0];
};
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function suggestKey(name) {
  const words = name.normalize('NFD').replace(/[^\w\s]/g, '').replace(/_/g, '').toUpperCase().split(/\s+/).filter(Boolean);
  const s = words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] || '').slice(0, 4);
  return s.replace(/^\d+/, '').slice(0, 8);
}
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const matches = (issue, f) => (!f.q || plain(`${issue.key} ${issue.title} ${issue.description} ${issue.labels.join(' ')}`).includes(plain(f.q)))
  && (!f.people.length || f.people.includes(issue.assignee_id ?? 0))
  && (!f.type || issue.type === f.type)
  && (!f.priority || issue.priority === f.priority)
  && (!f.label || issue.labels.includes(f.label));
