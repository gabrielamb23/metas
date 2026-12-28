// Histórico de uma meta, mês a mês: o que foi concluído, os dias pendentes e as ausências.

import { html, useState } from '../vendor/preact-htm.js';
import { IconChevronLeft, IconChevronRight } from './icons.js';
import { goalKind } from '../core/progress.js';
import { isPending } from '../core/records.js';
import { formatInteger } from '../core/format.js';
import {
  monthStart, monthEnd, eachDay, parseISO, toISO, isoWeekday, firstDayOfYear, lastDayOfYear, MONTH_NAMES,
} from '../core/dates.js';

const INITIALS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

export function GoalHistory({ goalId, year, today, days, books }) {
  const kind = goalKind(goalId);
  const first = firstDayOfYear(year);
  const last = lastDayOfYear(year);
  const lastMonth = monthStart(today < first ? first : today > last ? last : today);
  const [month, setMonth] = useState(lastMonth);

  const { y, m } = parseISO(month);
  const dates = eachDay(month, monthEnd(month));
  const lead = isoWeekday(month) - 1;
  const booksByDate = new Map();
  if (kind === 'books') for (const b of books) booksByDate.set(b.finishedOn, (booksByDate.get(b.finishedOn) || 0) + 1);

  let total = 0;
  let elapsed = 0;
  const cells = dates.map((date) => {
    const day = days.get(date);
    const future = date > today;
    if (!future) elapsed++;
    let mark = null;
    let label = null;
    if (future) {
      // Futuro: nada realizado ainda; só as ausências planejadas aparecem.
      if (day?.absence) mark = 'absence';
      return { date, future, mark, label, d: parseISO(date).d };
    }
    if (kind === 'books') {
      const n = booksByDate.get(date) || 0;
      total += n;
      if (n) {
        mark = 'hit';
        if (n > 1) label = String(n);
      }
    } else if (kind === 'work') {
      const p = day?.pomodoros;
      if (p !== null && p !== undefined) {
        total += p;
        label = String(p);
      }
    } else if (day?.habits?.[goalId]) {
      total++;
      mark = 'hit';
    }
    if (!mark && label === null) {
      if (day?.absence) mark = 'absence';
      else if (isPending(date, day, today)) mark = 'pending';
    }
    return { date, future, mark, label, d: parseISO(date).d };
  });

  const summary = kind === 'work'
    ? `${formatInteger(total)} Pomodoros no mês`
    : kind === 'books'
      ? `${formatInteger(total)} ${total === 1 ? 'livro concluído' : 'livros concluídos'} no mês`
      : `Concluído em ${total} de ${elapsed} ${elapsed === 1 ? 'dia' : 'dias'}`;

  const go = (dir) => setMonth(toISO(y, m + dir, 1));

  return html`
    <section class="card hist">
      <div class="month-head">
        <button class="week-arrow" aria-label="Mês anterior" disabled=${m === 1} onClick=${() => go(-1)}><${IconChevronLeft} /></button>
        <span class="month-title">${MONTH_NAMES[m - 1]} de ${y}</span>
        <button class="week-arrow" aria-label="Próximo mês" disabled=${month >= lastMonth} onClick=${() => go(1)}><${IconChevronRight} /></button>
      </div>
      <p class="hist-summary">${summary}</p>
      <div class="hist-grid">
        ${INITIALS.map((t) => html`<span class="month-wd">${t}</span>`)}
        ${Array.from({ length: lead }, () => html`<span></span>`)}
        ${cells.map((c) => html`
          <span class="hist-cell ${c.future ? 'is-future' : ''} ${c.date === today ? 'is-today' : ''}">
            <span class="hist-num">${c.d}</span>
            ${c.label !== null
              ? html`<span class="hist-label">${c.label}</span>`
              : html`<span class="day-mark ${c.mark ? `mark-${c.mark}` : ''}"></span>`}
          </span>`)}
      </div>
      <div class="cal-legend">
        ${kind === 'work'
          ? html`<span><span class="hist-label">12</span>Pomodoros</span>`
          : html`<span><span class="day-mark mark-hit"></span>${kind === 'books' ? 'Livro concluído' : 'Concluído'}</span>`}
        <span><span class="day-mark mark-pending"></span>Pendente</span>
        <span><span class="day-mark mark-absence"></span>Ausência</span>
      </div>
    </section>
  `;
}
