// Datas do calendário, sempre como texto "AAAA-MM-DD".
// Toda a aritmética é feita em UTC, para não depender do fuso do aparelho.
// O "agora" no fuso de Brasília fica em clock.js.

export const TIME_ZONE = 'America/Sao_Paulo';

const MS_DAY = 86400000;

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function toISO(y, m, d) {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

export function isValidISO(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const { y, m, d } = parseISO(iso);
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= daysInMonth(y, m);
}

function toUTC(iso) {
  const { y, m, d } = parseISO(iso);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms) {
  const dt = new Date(ms);
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addDays(iso, n) {
  return fromUTC(toUTC(iso) + n * MS_DAY);
}

// Diferença em dias: b − a.
export function diffDays(a, b) {
  return Math.round((toUTC(b) - toUTC(a)) / MS_DAY);
}

export function compare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

// Dia da semana ISO: 1 = segunda … 7 = domingo.
export function isoWeekday(iso) {
  const wd = new Date(toUTC(iso)).getUTCDay(); // 0 = domingo
  return wd === 0 ? 7 : wd;
}

export function isWeekday(iso) {
  return isoWeekday(iso) <= 5;
}

export function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInYear(y) {
  return isLeapYear(y) ? 366 : 365;
}

export function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function yearOf(iso) {
  return parseISO(iso).y;
}

export function firstDayOfYear(y) {
  return toISO(y, 1, 1);
}

export function lastDayOfYear(y) {
  return toISO(y, 12, 31);
}

// 1º de janeiro = dia 1.
export function dayOfYear(iso) {
  return diffDays(firstDayOfYear(yearOf(iso)), iso) + 1;
}

// Dias de segunda a sexta entre a e b, incluindo os dois extremos (0 se b < a).
export function weekdaysBetween(a, b) {
  const total = diffDays(a, b) + 1;
  if (total <= 0) return 0;
  const fullWeeks = Math.floor(total / 7);
  let count = fullWeeks * 5;
  let wd = isoWeekday(a);
  for (let i = 0; i < total % 7; i++) {
    if (wd <= 5) count++;
    wd = wd === 7 ? 1 : wd + 1;
  }
  return count;
}

export function weekdaysInYear(y) {
  return weekdaysBetween(firstDayOfYear(y), lastDayOfYear(y));
}

// Segunda-feira da semana da data (a semana vai de segunda a domingo).
export function weekStart(iso) {
  return addDays(iso, 1 - isoWeekday(iso));
}

export function monthStart(iso) {
  const { y, m } = parseISO(iso);
  return toISO(y, m, 1);
}

export function monthEnd(iso) {
  const { y, m } = parseISO(iso);
  return toISO(y, m, daysInMonth(y, m));
}

// Lista de datas de a até b, incluindo os extremos.
export function eachDay(a, b) {
  const out = [];
  for (let d = a; d <= b; d = addDays(d, 1)) out.push(d);
  return out;
}

// ---------- Textos em português ----------

export const WEEKDAY_NAMES = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];
export const WEEKDAY_SHORT = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
export const MONTH_NAMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function dayLabel(d) {
  return d === 1 ? '1º' : String(d);
}

// "4 de janeiro"
export function formatDayMonth(iso) {
  const { m, d } = parseISO(iso);
  return `${dayLabel(d)} de ${MONTH_NAMES[m - 1]}`;
}

// "segunda-feira, 4 de janeiro"
export function formatLong(iso) {
  return `${WEEKDAY_NAMES[isoWeekday(iso) - 1]}, ${formatDayMonth(iso)}`;
}

// "1º de janeiro de 2027"
export function formatFull(iso) {
  return `${formatDayMonth(iso)} de ${parseISO(iso).y}`;
}

// "04/01/2027"
export function formatShort(iso) {
  const { y, m, d } = parseISO(iso);
  return `${pad2(d)}/${pad2(m)}/${y}`;
}

// Minutos desde a meia-noite → "17h05"
export function formatClock(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h${pad2(m)}`;
}

// "08:00" → 480
export function parseHHMM(text) {
  const [h, m] = text.split(':').map(Number);
  return h * 60 + m;
}

export function toHHMM(minutes) {
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}
