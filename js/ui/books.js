// Aba Livros: indicadores da leitura e biblioteca visual em ordem de conclusão.

import { html, useState, useMemo } from '../vendor/preact-htm.js';
import { TopBar } from './common.js';
import { Cover } from './cover.js';
import { BookSheet } from './book-sheet.js';
import { IconBooks, IconPlus, Star } from './icons.js';
import { configFor } from './data.js';
import { bookStats, finishBounds } from '../core/books.js';
import { formatNumber, formatInteger } from '../core/format.js';
import { MONTH_NAMES, parseISO, formatDayMonth, yearOf } from '../core/dates.js';
import { FIRST_YEAR } from '../core/config.js';
import { bookYears } from '../core/years.js';

const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const SHORT_MONTH = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

// "20 de jan."
function shortDate(iso) {
  const { m, d } = parseISO(iso);
  return `${d} de ${SHORT_MONTH[m - 1]}`;
}

function MonthBars({ byMonth, currentMonth }) {
  const max = Math.max(1, ...byMonth);
  return html`
    <div class="month-bars" role="img" aria-label=${byMonth.map((n, i) => `${MONTH_NAMES[i]}: ${n}`).join(', ')}>
      ${byMonth.map((n, i) => html`
        <div class="month-bar ${i === currentMonth ? 'is-current' : ''}">
          <span class="month-bar-num">${n || ''}</span>
          <span class="month-bar-track"><span class="month-bar-fill" style=${`height:${(n / max) * 100}%`}></span></span>
          <span class="month-bar-label">${MONTH_INITIALS[i]}</span>
        </div>`)}
    </div>`;
}

function SmallStars({ rating }) {
  if (!rating) return null;
  return html`
    <span class="small-stars" aria-label=${`${rating} de 5 estrelas`}>
      ${[1, 2, 3, 4, 5].map((n) => html`<${Star} filled=${n <= rating} />`)}
    </span>`;
}

export function BooksScreen({ ctx }) {
  const { now, data, store } = ctx;
  // Abre no ano do calendário (mesmo que as metas dele ainda não tenham sido criadas).
  const years = bookYears(data.configs, now.date);
  const [viewYear, setViewYear] = useState(Math.max(FIRST_YEAR, yearOf(now.date)));
  const year = years.includes(viewYear) ? viewYear : years[years.length - 1];
  const config = data.configs.get(year) ?? configFor(data.configs, now.date);
  const target = config.goals.leitura;
  const stats = useMemo(() => bookStats(data.books, year, now.date, target), [data.books, year, now.date, target]);
  const bounds = finishBounds(year, now.date);
  const [sheet, setSheet] = useState(null); // null | 'new' | livro

  const currentMonth = now.date.startsWith(String(year)) ? parseISO(now.date).m - 1 : -1;

  return html`
    <main class="screen books-screen">
      <${TopBar} eyebrow=${String(year)} title="Livros" ctx=${ctx} />

      ${years.length > 1 && html`
        <div class="segmented year-picker" role="group" aria-label="Ano">
          ${years.map((y) => html`
            <button aria-pressed=${y === year} onClick=${() => setViewYear(y)}>${y}</button>`)}
        </div>`}

      <section class="card books-summary">
        <div class="hero-line">
          <span class="hero-num">${formatInteger(stats.count)}</span>
          <span class="hero-of">de ${formatInteger(target)} livros</span>
        </div>
        <div class="books-progress"><span style=${`width:${Math.min(100, stats.percent * 100)}%`}></span></div>
        <div class="books-stats">
          <div><span class="books-stat-num">${stats.reached ? 'Meta alcançada' : formatInteger(stats.remaining)}</span><span class="books-stat-label">${stats.reached ? 'continua somando' : now.date > `${year}-12-31` ? 'faltaram' : stats.remaining === 1 ? 'falta' : 'faltam'}</span></div>
          <div><span class="books-stat-num">${formatNumber(stats.percent * 100)}%</span><span class="books-stat-label">da meta</span></div>
          <div><span class="books-stat-num">${stats.monthlyAverage === null ? '—' : formatNumber(stats.monthlyAverage)}</span><span class="books-stat-label">por mês</span></div>
        </div>
        ${stats.monthlyAverageWaiting && html`<p class="books-hint">A média aparece a partir de fevereiro.</p>`}
        <h3 class="card-title books-month-title">Livros por mês</h3>
        <${MonthBars} byMonth=${stats.byMonth} currentMonth=${currentMonth} />
      </section>

      ${stats.books.length === 0
        ? html`
          <div class="empty">
            <div class="empty-icon"><${IconBooks} /></div>
            <p class="empty-title">Nenhum livro ainda</p>
            <p class="muted small">${bounds.possible
              ? `Os livros que você concluir em ${year} aparecem aqui, em ordem de conclusão.`
              : `Você poderá registrar livros a partir de 1º de janeiro de ${year}.`}</p>
          </div>`
        : html`
          <h2 class="section-label">Biblioteca</h2>
          <div class="library">
            ${stats.books.map((book, i) => html`
              <button class="book" onClick=${() => setSheet(book)} aria-label=${`${i + 1}º livro: ${book.title}, de ${book.author}, concluído em ${formatDayMonth(book.finishedOn)}`}>
                <span class="book-cover"><${Cover} store=${store} book=${book} /></span>
                <span class="book-title">${book.title}</span>
                <span class="book-author">${book.author}</span>
                <span class="book-meta">${i + 1}º · ${shortDate(book.finishedOn)}</span>
                <${SmallStars} rating=${book.rating} />
              </button>`)}
          </div>`}

      <button class="fab" aria-label="Adicionar livro" disabled=${!bounds.possible} onClick=${() => setSheet('new')}>
        <${IconPlus} />
      </button>

      ${sheet && html`
        <${BookSheet} ctx=${ctx} year=${year} book=${sheet === 'new' ? null : sheet} onClose=${() => setSheet(null)} />`}
    </main>
  `;
}
