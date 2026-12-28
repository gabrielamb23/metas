// Indicadores de produtividade da tela detalhada do trabalho (especificação, seção 6).
// Os gráficos daqui mostram totais por período, não o acumulado.
// Campo vazio nunca conta como zero: cada métrica usa só os dias com os campos necessários.

import {
  firstDayOfYear, lastDayOfYear, addDays, diffDays, eachDay, isWeekday, weekStart,
  monthStart, monthEnd, parseISO, toISO, daysInMonth,
} from './dates.js';
import { FIRST_DAY } from './records.js';

const filled = (v) => v !== null && v !== undefined;

// Períodos do ano (semanas de segunda a domingo, ou meses) até a semana/mês de hoje.
export function periodsOfYear(year, today, unit) {
  const first = firstDayOfYear(year);
  const last = lastDayOfYear(year);
  const stop = today < last ? today : last;
  const out = [];
  if (stop < first) return out;
  let start = first;
  while (start <= stop) {
    const naturalEnd = unit === 'week' ? addDays(weekStart(start), 6) : monthEnd(start);
    const end = naturalEnd > last ? last : naturalEnd;
    out.push({ start, end, current: today >= start && today <= end });
    start = addDays(end, 1);
  }
  return out;
}

function daysIn(days, from, to) {
  const out = [];
  for (const date of eachDay(from, to)) {
    const d = days.get(date);
    if (d) out.push(d);
  }
  return out;
}

// Interrupções e pausas de um conjunto de dias.
export function qualityOf(dayList) {
  let invalidDays = 0, invalid = 0;
  let rateDone = 0, rateInvalid = 0;
  let internalDays = 0, internal = 0;
  let externalDays = 0, external = 0;
  let per10Days = 0, per10Interruptions = 0, per10Internal = 0, per10External = 0, per10Started = 0;
  let pauseDays = 0, pause = 0;
  let missingInvalid = 0; // dias com interrupções anotadas e "Invalidados" vazio

  for (const d of dayList) {
    const q = d.quality || {};
    const p = d.pomodoros;
    if (filled(q.invalidados)) {
      invalidDays++;
      invalid += q.invalidados;
      if (filled(p)) {
        rateDone += p;
        rateInvalid += q.invalidados;
      }
    }
    if (filled(q.internas)) {
      internalDays++;
      internal += q.internas;
    }
    if (filled(q.externas)) {
      externalDays++;
      external += q.externas;
    }
    if (!filled(q.invalidados) && (filled(q.internas) || filled(q.externas))) missingInvalid++;
    if (filled(p) && filled(q.invalidados) && filled(q.internas) && filled(q.externas)) {
      per10Days++;
      per10Started += p + q.invalidados;
      per10Internal += q.internas;
      per10External += q.externas;
      per10Interruptions += q.internas + q.externas;
    }
    if (filled(q.pausa_excedente)) {
      pauseDays++;
      pause += q.pausa_excedente;
    }
  }

  const rateBase = rateDone + rateInvalid;
  return {
    invalid: invalidDays ? invalid : null,
    invalidDays,
    completionRate: rateBase > 0 ? rateDone / rateBase : null,
    internal: internalDays ? internal : null,
    external: externalDays ? external : null,
    per10: per10Started > 0 ? (per10Interruptions / per10Started) * 10 : null,
    per10Internal: per10Started > 0 ? (per10Internal / per10Started) * 10 : null,
    per10External: per10Started > 0 ? (per10External / per10Started) * 10 : null,
    per10Days,
    missingInvalid,
    pauseTotal: pauseDays ? pause : null,
    pausePerDay: pauseDays ? pause / pauseDays : null,
    pauseDays,
  };
}

function totalPomodoros(dayList) {
  return dayList.reduce((s, d) => s + (d.pomodoros ?? 0), 0);
}

// Comparação com o período anterior (especificação 5.8), só com os dias encerrados:
// a semana ou o mês atual até ontem contra os mesmos dias do período anterior.
// Assim o número não fica pior de manhã. No primeiro dia do período ainda não há o que comparar.
export function comparePrevious(days, today, unit) {
  const start = unit === 'week' ? weekStart(today) : monthStart(today);
  const end = addDays(today, -1);
  const length = Math.max(0, diffDays(start, end) + 1);
  let prevStart;
  if (unit === 'week') {
    prevStart = addDays(start, -7);
  } else {
    const { y, m } = parseISO(start);
    prevStart = m === 1 ? toISO(y - 1, 12, 1) : toISO(y, m - 1, 1);
  }
  if (length === 0) return { start, end, length, prevStart, prevEnd: null, current: null, previous: null };
  const prev = parseISO(prevStart);
  const prevLength = unit === 'week' ? length : Math.min(length, daysInMonth(prev.y, prev.m));
  const prevEnd = addDays(prevStart, prevLength - 1);
  const current = totalPomodoros(daysIn(days, start, end));
  // Sem registros possíveis no período anterior (antes de 1º/1/2027): indisponível.
  const previous = prevStart < FIRST_DAY ? null : totalPomodoros(daysIn(days, prevStart, prevEnd));
  return { start, end, length, prevStart, prevEnd, current, previous };
}

export function workStats({ config, today, days }) {
  const year = config.year;
  const first = firstDayOfYear(year);
  const last = lastDayOfYear(year);
  const ref = config.pomodoro.dailyReference;

  // Dias encerrados do ano (até ontem).
  const closedEnd = today > last ? last : addDays(today, -1);
  const closedDates = closedEnd >= first ? eachDay(first, closedEnd) : [];
  let closedTotal = 0, weekdayTotal = 0, weekdayCount = 0, weekendTotal = 0, weekendCount = 0;
  for (const date of closedDates) {
    const p = days.get(date)?.pomodoros ?? 0;
    closedTotal += p;
    if (isWeekday(date)) {
      weekdayTotal += p;
      weekdayCount++;
    } else {
      weekendTotal += p;
      weekendCount++;
    }
  }

  const yearEnd = today < last ? today : last;
  const yearDays = yearEnd >= first ? daysIn(days, first, yearEnd) : [];

  const series = (unit) => periodsOfYear(year, today, unit).map((period) => {
    const list = daysIn(days, period.start, period.end > today ? today : period.end);
    const workdays = eachDay(period.start, period.end).filter(isWeekday).length;
    return {
      ...period,
      total: totalPomodoros(list),
      reference: ref * workdays, // 70 numa semana completa
      quality: qualityOf(list),
    };
  });

  return {
    averagePerDay: closedDates.length ? closedTotal / closedDates.length : null,
    referenceUse: weekdayCount ? weekdayTotal / (weekdayCount * ref) : null,
    weekdayAverage: weekdayCount ? weekdayTotal / weekdayCount : null,
    weekendAverage: weekendCount ? weekendTotal / weekendCount : null,
    weekendTotal,
    weeks: series('week'),
    months: series('month'),
    quality: qualityOf(yearDays),
    compareWeek: today >= first && today <= last ? comparePrevious(days, today, 'week') : null,
    compareMonth: today >= first && today <= last ? comparePrevious(days, today, 'month') : null,
  };
}
