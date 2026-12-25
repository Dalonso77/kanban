export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = (m) => { throw new HttpError(400, m); };

export const found = (row, what) => { if (!row) throw new HttpError(404, `${what} no existe.`); return row; };

const text = (label, max, required) => (v) => {
  if (typeof v !== 'string') bad(`${label}: se esperaba texto.`);
  const s = v.trim();
  if (required && !s) bad(`Escribe ${label}.`);
  if (s.length > max) bad(`${label}: máximo ${max} caracteres.`);
  return s;
};
const oneOf = (label, values) => (v) => (values.includes(v) ? v : bad(`${label} no válido.`));
const intOrNull = (label, min, max) => (v) => {
  if (v === null || v === '') return null;
  return Number.isInteger(v) && v >= min && v <= max ? v : bad(`${label}: usa un número entero de ${min} a ${max}.`);
};
const color = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : bad('Color no válido.'));
const flag = (v) => (v ? 1 : 0);
const date = (v) => {
  if (v === null || v === '') return null;
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
  return ok ? v : bad('Fecha no válida.');
};
const labels = (v) => {
  if (!Array.isArray(v) || v.length > 20) bad('Máximo 20 etiquetas.');
  const clean = v.map(text('la etiqueta', 30, true));
  return clean.filter((l, i) => clean.findIndex((x) => x.toLowerCase() === l.toLowerCase()) === i);
};

export const rules = {
  project: {
    name: text('el nombre del proyecto', 80, true),
    description: text('Descripción', 1000),
    color,
    key: (v) => {
      const k = String(v ?? '').trim().toUpperCase();
      return /^[A-Z][A-Z0-9]{1,7}$/.test(k) ? k : bad('La clave lleva de 2 a 8 letras o números y empieza por letra.');
    },
  },
  column: {
    name: text('el nombre de la columna', 40, true),
    color,
    wip_limit: intOrNull('Límite', 1, 999),
    is_done: flag,
  },
  issue: {
    title: text('el título', 200, true),
    description: text('Descripción', 20000),
    type: oneOf('Tipo', ['tarea', 'historia', 'error', 'mejora']),
    priority: oneOf('Prioridad', ['urgente', 'alta', 'media', 'baja']),
    assignee_id: intOrNull('Persona', 1, Number.MAX_SAFE_INTEGER),
    due_date: date,
    labels,
  },
  member: { name: text('el nombre', 60, true), color },
  comment: { body: text('el comentario', 5000, true), author_id: intOrNull('Persona', 1, Number.MAX_SAFE_INTEGER) },
  check: { text: text('el punto de la lista', 300, true), done: flag },
};

/** Devuelve solo los campos conocidos, ya validados. */
export function pick(rule, body, required = []) {
  const out = {};
  for (const k of Object.keys(rule)) {
    if (body?.[k] !== undefined) out[k] = rule[k](body[k]);
    else if (required.includes(k)) rule[k](typeof body?.[k] === 'undefined' ? '' : body[k]);
  }
  return out;
}
