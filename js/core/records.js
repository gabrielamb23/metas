// Formato do registro de um dia e regras de "registrado / pendente".
// As funções de alteração nunca mudam o dia recebido: devolvem uma cópia nova.

import { DAILY_HABITS, QUALITY_FIELDS, FIRST_YEAR } from './config.js';
import { firstDayOfYear } from './dates.js';

// Um dia sem nenhum registro. Campo vazio é sempre null, nunca 0.
export function emptyDay(date) {
  const quality = {};
  for (const f of QUALITY_FIELDS) quality[f.id] = null;
  return {
    date,
    habits: {}, // { paginas_matinais: true, ... } — só os marcados
    pomodoros: null, // null = não preenchido; 0 = zero informado
    quality,
    absence: null, // null ou 'ferias' | 'folga' | 'doenca' | 'outro'
    reviewed: false, // botão "Dia revisado"
  };
}

// Completa um registro antigo ou parcial com os campos que faltarem.
export function normalizeDay(day, date) {
  const base = emptyDay(day?.date ?? date);
  if (!day) return base;
  return {
    ...base,
    ...day,
    habits: { ...(day.habits || {}) },
    quality: { ...base.quality, ...(day.quality || {}) },
  };
}

export function isHabitDone(day, habitId) {
  return Boolean(day?.habits?.[habitId]);
}

export function hasQuality(day) {
  return Boolean(day?.quality) && Object.values(day.quality).some((v) => v !== null && v !== undefined);
}

// Um dia é registrado quando tem qualquer registro (especificação 4.1.1).
export function isDayRegistered(day) {
  if (!day) return false;
  if (day.reviewed) return true;
  if (day.absence) return true;
  if (day.pomodoros !== null && day.pomodoros !== undefined) return true;
  if (DAILY_HABITS.some((h) => isHabitDone(day, h.id))) return true;
  return hasQuality(day);
}

// Só hábitos e trabalho (sem contar ausência nem "dia revisado").
export function hasActivity(day) {
  if (!day) return false;
  if (day.pomodoros !== null && day.pomodoros !== undefined) return true;
  if (DAILY_HABITS.some((h) => isHabitDone(day, h.id))) return true;
  return hasQuality(day);
}

// ---------- Alterações ----------

export function toggleHabit(day, habitId) {
  const habits = { ...day.habits };
  if (habits[habitId]) delete habits[habitId];
  else habits[habitId] = true;
  return { ...day, habits };
}

// Aceita só inteiros ≥ 0, ou null (não preenchido).
export function cleanCount(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) return undefined; // inválido
  return n;
}

export function setPomodoros(day, value) {
  const n = cleanCount(value);
  if (n === undefined) return day;
  return { ...day, pomodoros: n };
}

export function stepPomodoros(day, delta) {
  const current = day.pomodoros ?? 0;
  return { ...day, pomodoros: Math.max(0, current + delta) };
}

export function setQuality(day, fieldId, value) {
  const n = cleanCount(value);
  if (n === undefined) return day;
  return { ...day, quality: { ...day.quality, [fieldId]: n } };
}

// Sugerir o atalho "Marcar 0" em Invalidados: interrupções anotadas e Invalidados vazio.
// É só uma sugestão: nada é preenchido sem o toque.
export function suggestZeroInvalid(day) {
  const q = day?.quality || {};
  const has = (v) => v !== null && v !== undefined;
  return !has(q.invalidados) && (has(q.internas) || has(q.externas));
}

export function toggleReviewed(day) {
  return { ...day, reviewed: !day.reviewed };
}

export function setAbsence(day, absence) {
  return { ...day, absence: absence || null };
}

// ---------- Datas permitidas ----------

export const FIRST_DAY = firstDayOfYear(FIRST_YEAR);

// Hábitos e Pomodoros: de 1º/1/2027 até hoje. Nada no futuro.
export function canRecord(date, today) {
  return date >= FIRST_DAY && date <= today;
}

// Ausências podem ir para o futuro (férias planejadas), até o fim do ano seguinte.
export function canMarkAbsence(date, today) {
  const limit = `${Number(today.slice(0, 4)) + 1}-12-31`;
  return date >= FIRST_DAY && date <= limit;
}

// Dias passados (encerrados) sem nenhum registro: pendentes.
export function isPending(date, day, today) {
  return date >= FIRST_DAY && date < today && !isDayRegistered(day);
}
