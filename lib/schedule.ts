/* Fecha y hora de un partido programado.
   Sin cambios en la base: la columna matches.scheduled_at (texto) guarda "AAAA-MM-DD HH:MM".
   Los partidos viejos solo tienen la hora ("21:30") o texto libre: se toman como de hoy. */

export interface Sched { date: string | null; time: string }

const DATE_RE = /^(\d{4}-\d{2}-\d{2})(?:\s+(.*))?$/;
const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** "2026-12-17 21:30" → { date: '2026-12-17', time: '21:30' }; "21:30" → { date: null, time: '21:30' } */
export function parseSched(raw: string | null | undefined): Sched {
  const s = String(raw ?? '').trim();
  const m = DATE_RE.exec(s);
  return m ? { date: m[1], time: (m[2] || '').trim() } : { date: null, time: s };
}
export function joinSched(date: string, time: string): string {
  return [date.trim(), time.trim()].filter(Boolean).join(' ');
}

/** Fecha local de hoy como AAAA-MM-DD */
export function todayISO(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Día del partido; sin fecha o con fecha pasada (todavía pendiente) cuenta como hoy */
export function effectiveDate(raw: string | null | undefined, today: string = todayISO()): string {
  const { date } = parseSched(raw);
  return date && date > today ? date : today;
}
export const isOtherDay = (raw: string | null | undefined, today: string = todayISO()) => {
  const { date } = parseSched(raw);
  return !!date && date !== today;
};

/** "2026-12-17" → "Jueves 17" */
export function dayLabel(date: string): string {
  const [y, mo, d] = date.split('-').map(Number);
  return `${DAYS[new Date(y, mo - 1, d).getDay()]} ${d}`;
}

/** Texto para mostrar: "21:30 hs" si es hoy, "Jueves 17 · 21:30 hs" si es otro día. Vacío si no hay nada. */
export function schedLabel(raw: string | null | undefined, today: string = todayISO()): string {
  const { date, time } = parseSched(raw);
  const hs = time ? (/^\d{1,2}(:\d{2})?$/.test(time) ? `${time} hs` : time) : '';
  if (!date || date === today) return hs;
  return [dayLabel(date), hs].filter(Boolean).join(' · ');
}

/** Clave para ordenar: fecha efectiva + hora (los sin hora van al final de su día) */
export function schedKey(raw: string | null | undefined, today: string = todayISO()): string {
  const { time } = parseSched(raw);
  const hm = /^(\d{1,2}):?(\d{2})?/.exec(time);
  const t = hm ? `${hm[1].padStart(2, '0')}:${hm[2] || '00'}` : '99:99';
  return `${effectiveDate(raw, today)} ${t}`;
}
