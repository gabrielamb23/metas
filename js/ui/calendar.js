// Faixa da semana e calendário do mês, com marcas discretas:
// ponto = dia registrado; anel = dia passado ainda pendente; traço = ausência.

import { html, useState } from '../vendor/preact-htm.js';
import { Sheet } from './common.js';
import { IconChevronLeft, IconChevronRight } from './icons.js';
import { ABSENCE_TYPES } from '../core/config.js';
import {
  addDays, weekStart, monthStart, monthEnd, eachDay, parseISO, toISO,
  MONTH_NAMES, WEEKDAY_SHORT, WEEKDAY_NAMES, isoWeekday, formatDayMonth,
} from '../core/dates.js';
import { FIRST_DAY, canRecord, isDayRegistered, isPending } from '../core/records.js';

const INITIALS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

function markOf(date, day, today) {
  if (date > today) return day?.absence ? 'absence' : null;
  if (day?.absence) return 'absence';
  if (isDayRegistered(day)) return 'done';
  if (isPending(date, day, today)) return 'pending';
  return null;
}

function describe(date, day, today) {
  const parts = [`${WEEKDAY_NAMES[isoWeekday(date) - 1]}, ${formatDayMonth(date)}`];
  const mark = markOf(date, day, today);
  if (mark === 'done') parts.push('registrado');
  if (mark === 'pending') parts.push('pendente');
  if (mark === 'absence') parts.push(ABSENCE_TYPES.find((a) => a.id === day.absence)?.name || 'ausência');
  if (date === today) parts.push('hoje');
  return parts.join(', ');
}

function DayCell({ date, day, today, selected, onSelect, showInitial, dimmed }) {
  const enabled = canRecord(date, today);
  const mark = markOf(date, day, today);
  const { d } = parseISO(date);
  return html`
    <button
      class="day-cell ${selected ? 'is-selected' : ''} ${date === today ? 'is-today' : ''} ${dimmed ? 'is-dimmed' : ''}"
      disabled=${!enabled}
      aria-label=${describe(date, day, today)}
      aria-pressed=${selected}
      onClick=${() => onSelect(date)}
    >
      ${showInitial && html`<span class="day-initial">${INITIALS[isoWeekday(date) - 1]}</span>`}
      <span class="day-num">${d}</span>
      <span class="day-mark ${mark ? `mark-${mark}` : ''}"></span>
    </button>
  `;
}

export function WeekStrip({ selected, today, days, onSelect }) {
  const start = weekStart(selected);
  const week = eachDay(start, addDays(start, 6));
  const canPrev = addDays(start, -1) >= FIRST_DAY;
  const canNext = addDays(start, 7) <= today;
  const go = (delta) => {
    let target = addDays(selected, delta);
    if (target > today) target = today;
    if (target < FIRST_DAY) target = FIRST_DAY;
    onSelect(target);
  };

  return html`
    <div class="week">
      <button class="week-arrow" aria-label="Semana anterior" disabled=${!canPrev} onClick=${() => go(-7)}><${IconChevronLeft} /></button>
      <div class="week-days">
        ${week.map((date) => html`
          <${DayCell} date=${date} day=${days.get(date)} today=${today} selected=${date === selected} onSelect=${onSelect} showInitial />`)}
      </div>
      <button class="week-arrow" aria-label="Próxima semana" disabled=${!canNext} onClick=${() => go(7)}><${IconChevronRight} /></button>
    </div>
  `;
}

export function CalendarSheet({ selected, today, days, onSelect, onClose }) {
  const [month, setMonth] = useState(monthStart(selected));
  const { y, m } = parseISO(month);
  const prevMonth = m === 1 ? toISO(y - 1, 12, 1) : toISO(y, m - 1, 1);
  const nextMonth = m === 12 ? toISO(y + 1, 1, 1) : toISO(y, m + 1, 1);
  const canPrev = monthEnd(prevMonth) >= FIRST_DAY;
  const canNext = nextMonth <= today;

  const lead = isoWeekday(month) - 1; // dias vazios antes do dia 1
  const cells = [...Array(lead).fill(null), ...eachDay(month, monthEnd(month))];

  const pick = (date) => {
    onSelect(date);
    onClose();
  };

  return html`
    <${Sheet} title="Calendário" onClose=${onClose}>
      <div class="month-head">
        <button class="week-arrow" aria-label="Mês anterior" disabled=${!canPrev} onClick=${() => setMonth(prevMonth)}><${IconChevronLeft} /></button>
        <span class="month-title">${MONTH_NAMES[m - 1]} de ${y}</span>
        <button class="week-arrow" aria-label="Próximo mês" disabled=${!canNext} onClick=${() => setMonth(nextMonth)}><${IconChevronRight} /></button>
      </div>
      <div class="month-grid" role="grid">
        ${WEEKDAY_SHORT.map((w) => html`<span class="month-wd">${w}</span>`)}
        ${cells.map((date) => (date
          ? html`<${DayCell} date=${date} day=${days.get(date)} today=${today} selected=${date === selected} onSelect=${pick} />`
          : html`<span></span>`))}
      </div>
      <div class="cal-legend">
        <span><i class="day-mark mark-done"></i>Registrado</span>
        <span><i class="day-mark mark-pending"></i>Pendente</span>
        <span><i class="day-mark mark-absence"></i>Ausência</span>
      </div>
      ${canRecord(today, today) && selected !== today && html`
        <button class="quiet-btn" onClick=${() => pick(today)}>Ir para hoje</button>`}
    <//>
  `;
}
