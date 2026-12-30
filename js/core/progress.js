// Cálculos da aba Progresso (especificação, seção 5).
// Funções puras: recebem os registros e a data/hora e devolvem números exatos.
// O arredondamento acontece só na tela.

import {
  firstDayOfYear, lastDayOfYear, daysInYear, weekdaysBetween, weekdaysInYear,
  dayOfYear, diffDays, addDays, isWeekday, yearOf, parseHHMM, eachDay,
} from './dates.js';
import { GOALS } from './config.js';
import { isDayRegistered } from './records.js';

const EPS = 1e-9;

export function goalKind(goalId) {
  return GOALS.find((g) => g.id === goalId)?.kind;
}

// ---------- Calendário do ano em relação a "hoje" ----------

export function yearInfo(year, today) {
  const first = firstDayOfYear(year);
  const last = lastDayOfYear(year);
  const totalDays = daysInYear(year);
  const totalWorkdays = weekdaysInYear(year);
  const before = today < first;
  const after = today > last;
  const todayInYear = !before && !after;

  // Dias encerrados: do 1º de janeiro até ontem.
  const closedDays = before ? 0 : after ? totalDays : diffDays(first, today);
  const lastClosed = closedDays > 0 ? addDays(first, closedDays - 1) : null;
  const closedWorkdays = lastClosed ? weekdaysBetween(first, lastClosed) : 0;

  // Dias restantes, incluindo hoje.
  const remainingDays = totalDays - closedDays;
  const remainingWorkdays = after ? 0 : weekdaysBetween(before ? first : today, last);
  // Dias úteis depois de hoje.
  const futureWorkdays = after ? 0 : before ? totalWorkdays : weekdaysBetween(addDays(today, 1), last);

  return {
    year, first, last, totalDays, totalWorkdays, before, after, todayInYear,
    closedDays, lastClosed, closedWorkdays, remainingDays, remainingWorkdays, futureWorkdays,
    todayIndex: todayInYear ? dayOfYear(today) - 1 : null,
  };
}

// ---------- Realizado ----------

// Quantidade de cada dia do ano para uma meta (índice 0 = 1º de janeiro).
export function dailyCounts(goalId, year, days, books = []) {
  const total = daysInYear(year);
  const counts = new Array(total).fill(0);
  const kind = goalKind(goalId);

  if (kind === 'books') {
    for (const b of books) {
      if (b?.finishedOn && yearOf(b.finishedOn) === year) counts[dayOfYear(b.finishedOn) - 1] += 1;
    }
    return counts;
  }

  for (const day of days.values()) {
    if (!day?.date || yearOf(day.date) !== year) continue;
    const i = dayOfYear(day.date) - 1;
    if (kind === 'work') counts[i] = day.pomodoros ?? 0; // vazio não soma nada
    else counts[i] = day.habits?.[goalId] ? 1 : 0; // no máximo uma conclusão por dia
  }
  return counts;
}

export function cumulative(counts) {
  const out = new Array(counts.length);
  let sum = 0;
  for (let i = 0; i < counts.length; i++) {
    sum += counts[i];
    out[i] = sum;
  }
  return out;
}

function sum(counts, from, to) {
  let s = 0;
  for (let i = from; i < to; i++) s += counts[i];
  return s;
}

// ---------- Esperado ----------

// Esperado acumulado ao fim de uma data (especificação 5.2).
export function expectedAtEndOf(goalId, config, date) {
  const year = config.year;
  const target = config.goals[goalId];
  const first = firstDayOfYear(year);
  const last = lastDayOfYear(year);
  if (date < first) return 0;
  if (date >= last) return target;
  if (goalKind(goalId) === 'work') {
    return (target * weekdaysBetween(first, date)) / weekdaysInYear(year);
  }
  return (target * dayOfYear(date)) / daysInYear(year);
}

// Esperado ao fim de cada dia do ano, para o gráfico.
export function expectedCurve(goalId, config) {
  const year = config.year;
  const target = config.goals[goalId];
  const total = daysInYear(year);
  const out = new Array(total);
  if (goalKind(goalId) === 'work') {
    const perWorkday = target / weekdaysInYear(year);
    let workdays = 0;
    let date = firstDayOfYear(year);
    for (let i = 0; i < total; i++) {
      if (isWeekday(date)) workdays++;
      out[i] = perWorkday * workdays;
      date = addDays(date, 1);
    }
  } else {
    for (let i = 0; i < total; i++) out[i] = (target * (i + 1)) / total;
  }
  out[total - 1] = target; // evita resíduo de arredondamento no último dia
  return out;
}

// ---------- Classificação (especificação 5.4) ----------

export function classify(diff, margin) {
  if (diff > margin + EPS) return 'ahead';
  if (diff < -margin - EPS) return 'behind';
  return 'even';
}

// ---------- Capacidade do expediente (especificação 5.6) ----------

// Minutos de expediente que ainda restam a partir de agora, sem contar o almoço.
export function workMinutesLeft(workday, minutes) {
  const start = parseHHMM(workday.start);
  const end = parseHHMM(workday.end);
  const lunchStart = parseHHMM(workday.lunchStart);
  const lunchEnd = parseHHMM(workday.lunchEnd);
  const from = Math.max(minutes, start);
  if (from >= end) return 0;
  const lunch = Math.max(0, Math.min(end, lunchEnd) - Math.max(from, lunchStart));
  return end - from - lunch;
}

// Pomodoros que ainda cabem hoje no expediente planejado (uma estimativa).
export function capacityToday(config, date, minutes, doneToday) {
  if (!isWeekday(date)) return 0;
  const { minutes: pomo, shortBreak, dailyCapacity } = config.pomodoro;
  const left = workMinutesLeft(config.workday, minutes);
  if (left <= 0) return 0;
  const fit = Math.floor((left + shortBreak) / (pomo + shortBreak)); // sem pausa depois do último
  return Math.max(0, Math.min(dailyCapacity - doneToday, fit));
}

// ---------- Resumo de uma meta ----------

export function goalSummary({ goalId, config, today, minutes, counts }) {
  const info = yearInfo(config.year, today);
  const kind = goalKind(goalId);
  const target = config.goals[goalId];
  const margin = config.margins[goalId] ?? 1;

  const doneUntilYesterday = sum(counts, 0, info.closedDays);
  const doneToday = info.todayInYear ? counts[info.todayIndex] : 0;
  const done = doneUntilYesterday + doneToday;

  // Esperado para classificar: só os dias encerrados (até ontem).
  const expected = info.lastClosed ? expectedAtEndOf(goalId, config, info.lastClosed) : 0;
  const diff = done - expected;
  const reached = done >= target;
  const remaining = Math.max(0, target - done);
  const needLeft = Math.max(0, target - doneUntilYesterday); // base estável durante o dia

  const weeklyAverage = info.closedDays > 0 ? (doneUntilYesterday / info.closedDays) * 7 : null;

  let weeklyNeeded = null;
  let perWorkday = null;
  if (reached) {
    weeklyNeeded = 0;
    perWorkday = kind === 'work' ? 0 : null;
  } else if (kind === 'work') {
    if (info.remainingWorkdays > 0) {
      perWorkday = needLeft / info.remainingWorkdays;
      weeklyNeeded = perWorkday * 5;
    }
  } else if (info.remainingDays > 0) {
    weeklyNeeded = (needLeft / info.remainingDays) * 7;
  }

  // Hábito diário: mais dias necessários do que dias disponíveis.
  const unreachable = kind === 'daily' && !reached && !info.after && needLeft > info.remainingDays;

  // Projeção: só com 14 dias encerrados ou mais (especificação 5.7).
  let projection = null;
  if (info.closedDays >= 14) {
    if (kind === 'work') {
      let weekdayDone = 0;
      let date = info.first;
      for (let i = 0; i < info.closedDays; i++) {
        if (isWeekday(date)) weekdayDone += counts[i];
        date = addDays(date, 1);
      }
      const rate = info.closedWorkdays > 0 ? weekdayDone / info.closedWorkdays : 0;
      projection = doneUntilYesterday + rate * info.remainingWorkdays;
    } else {
      projection = doneUntilYesterday + (doneUntilYesterday / info.closedDays) * info.remainingDays;
    }
  }

  const result = {
    goalId, kind, year: config.year, target, margin,
    done, doneToday, doneUntilYesterday, expected, diff,
    state: classify(diff, margin),
    percent: target > 0 ? done / target : 0,
    reached, remaining, weeklyAverage, weeklyNeeded, unreachable, projection,
    info,
  };

  if (kind === 'work') {
    const capacity = config.pomodoro.dailyCapacity;
    const today_ = info.todayInYear ? capacityToday(config, today, minutes, doneToday) : 0;
    const total = today_ + capacity * info.futureWorkdays;
    Object.assign(result, {
      perWorkday,
      aboveCapacity: perWorkday !== null && perWorkday > capacity + EPS,
      capacityToday: today_,
      capacityTotal: total,
      extraNeeded: Math.max(0, remaining - total),
      hours: (done * config.pomodoro.minutes) / 60,
    });
  }
  return result;
}

// Todas as metas de um ano de uma vez.
export function allSummaries({ config, today, minutes, days, books }) {
  return config.activeGoals.map((goalId) => {
    const counts = dailyCounts(goalId, config.year, days, books);
    return { counts, summary: goalSummary({ goalId, config, today, minutes, counts }) };
  });
}

// Datas do ano com ausência marcada (para a faixa discreta no gráfico).
export function absenceIndexes(year, days) {
  const out = [];
  for (const date of eachDay(firstDayOfYear(year), lastDayOfYear(year))) {
    if (days.get(date)?.absence) out.push(dayOfYear(date) - 1);
  }
  return out;
}

// ---------- Últimos 10 dias (minigráfico do resumo) ----------

export const RECENT_DAYS = 10;

/*
  Uma marca por dia, dos últimos 10 dias até hoje (ou até 31/12 num ano encerrado),
  nunca antes de 1º de janeiro. Nada antes do ano começar.
  Cada marca: { date, weekend, mark, pomodoros }
    mark: 'done' (concluído) | 'missed' (dia registrado sem o hábito) | 'absence' | null (pendente)
    pomodoros: número do dia ou null (não preenchido), só para o trabalho focado.
*/
export function recentMarks(goalId, year, today, days, count = RECENT_DAYS) {
  const first = firstDayOfYear(year);
  const last = lastDayOfYear(year);
  if (today < first) return [];
  const end = today > last ? last : today;
  const startCandidate = addDays(end, -(count - 1));
  const start = startCandidate < first ? first : startCandidate;
  const work = goalKind(goalId) === 'work';
  return eachDay(start, end).map((date) => {
    const day = days.get(date);
    const weekend = !isWeekday(date);
    const pomodoros = day?.pomodoros ?? null;
    let mark = null;
    if (work) {
      if (pomodoros !== null) mark = pomodoros > 0 ? 'done' : 'missed';
      else if (day?.absence) mark = 'absence';
    } else if (day?.habits?.[goalId]) mark = 'done';
    else if (day?.absence) mark = 'absence';
    else if (isDayRegistered(day)) mark = 'missed';
    return { date, weekend, mark, pomodoros: work ? pomodoros : null };
  });
}

