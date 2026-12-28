// Tela detalhada de uma meta: Burnup, indicadores, ritmo e histórico (especificação 5 e 6).

import { html, useState, useMemo } from '../vendor/preact-htm.js';
import { Burnup, stateColor } from './charts.js';
import { WorkStats } from './work-stats.js';
import { GoalHistory } from './goal-history.js';
import { IconChevronLeft, IconChevronRight, IconSettings } from './icons.js';
import { signed, statusOf, lastIndexOf, goalMeta, unitFor, visualState } from './progress.js';
import { cumulative, absenceIndexes } from '../core/progress.js';
import { formatNumber, formatInteger, formatDuration } from '../core/format.js';
import {
  dayOfYear, monthStart, monthEnd, weekStart, addDays, firstDayOfYear, lastDayOfYear,
  parseISO, formatDayMonth, MONTH_NAMES, isoWeekday, toISO,
} from '../core/dates.js';

const INITIALS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const SHORT_MONTH = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];

const pct = (x) => `${formatNumber(x * 100)}%`;
// No balanço, uma meta não alcançada nunca aparece arredondada para 100%.
const balancePct = (s) => `${formatNumber((s.reached ? Math.round(s.percent * 1000) : Math.floor(s.percent * 1000)) / 10)}%`;

function dateOfIndex(year, i) {
  return addDays(firstDayOfYear(year), i);
}

function shortRange(a, b) {
  const pa = parseISO(a);
  const pb = parseISO(b);
  if (pa.m === pb.m) return `${pa.d} a ${pb.d} de ${SHORT_MONTH[pb.m - 1]}`;
  return `${pa.d} de ${SHORT_MONTH[pa.m - 1]} a ${pb.d} de ${SHORT_MONTH[pb.m - 1]}`;
}

// Faixa de dias visível para cada filtro (zoom no acumulado anual).
function rangeFor(view, anchor, year) {
  const first = firstDayOfYear(year);
  const last = lastDayOfYear(year);
  if (view === 'month') {
    return { a: monthStart(anchor), b: monthEnd(anchor) };
  }
  if (view === 'week') {
    const ws = weekStart(anchor);
    const we = addDays(ws, 6);
    return { a: ws < first ? first : ws, b: we > last ? last : we };
  }
  return { a: first, b: last };
}

function axisLabels(view, a, b, year) {
  if (view === 'year') {
    return MONTH_INITIALS.map((t, m) => {
      const s = dayOfYear(toISO(year, m + 1, 1)) - 1;
      const e = dayOfYear(monthEnd(toISO(year, m + 1, 1)));
      return { k: (s + e) / 2, text: t };
    });
  }
  if (view === 'month') {
    const { d: lastDay } = parseISO(b);
    return [1, 8, 15, 22, 29].filter((d) => d <= lastDay).map((d) => ({ k: d - 0.5, text: String(d) }));
  }
  const out = [];
  let j = 0;
  for (let d = a; d <= b; d = addDays(d, 1), j++) out.push({ k: j + 0.5, text: INITIALS[isoWeekday(d) - 1] });
  return out;
}

function Row({ label, value, hint }) {
  return html`
    <div class="row stat-row">
      <span class="row-label">${label}${hint && html`<span class="stat-hint">${hint}</span>`}</span>
      <span class="stat-value">${value}</span>
    </div>`;
}

function Note({ children, tone }) {
  return html`<p class="note ${tone ? `note-${tone}` : ''}">${children}</p>`;
}

export function GoalDetail({ ctx, config, result, expected, onBack }) {
  const { now, data } = ctx;
  const { counts, summary: s } = result;
  const g = goalMeta(s.goalId);
  const year = config.year;
  const info = s.info;
  const status = statusOf(s);
  const color = stateColor(visualState(s));

  const real = useMemo(() => cumulative(counts), [counts]);
  const absences = useMemo(() => absenceIndexes(year, data.days), [year, data.days]);
  const lastIndex = lastIndexOf(info);

  const todayClamped = info.before ? firstDayOfYear(year) : info.after ? lastDayOfYear(year) : now.date;
  const [view, setView] = useState('year');
  const [anchor, setAnchor] = useState(todayClamped);
  const [picked, setPicked] = useState(null);

  const { a, b } = rangeFor(view, anchor, year);
  const from = dayOfYear(a) - 1;
  const to = dayOfYear(b) - 1;

  const changeView = (v) => {
    setView(v);
    setAnchor(todayClamped);
    setPicked(null);
  };
  const move = (dir) => {
    let next;
    if (view === 'month') {
      const { y, m } = parseISO(anchor);
      const mm = m + dir;
      next = toISO(y, mm, 1);
    } else {
      next = addDays(weekStart(anchor), 7 * dir);
    }
    setAnchor(next);
    setPicked(null);
  };
  const canPrev = view !== 'year' && a > firstDayOfYear(year);
  const canNext = view !== 'year' && b < lastDayOfYear(year);
  const periodLabel = view === 'month' ? MONTH_NAMES[parseISO(a).m - 1] : view === 'week' ? shortRange(a, b) : String(year);

  // Leitura do gráfico: o dia tocado ou, sem toque, hoje.
  const shown = picked ?? (lastIndex >= from && lastIndex <= to ? lastIndex : null);
  const shownDate = shown !== null ? dateOfIndex(year, shown) : null;
  // Em hoje, o esperado da leitura é o usado na classificação: só até ontem (especificação 5.3).
  const shownIsToday = shown !== null && shown === lastIndex && info.todayInYear;
  const shownExpected = shown === null ? null : shownIsToday ? s.expected : expected[shown];
  const shownReal = shown !== null && shown <= lastIndex ? real[shown] : null;

  const diffText = (() => {
    if (info.before) return `O acompanhamento começa em 1º de janeiro de ${year}.`;
    if (info.after) {
      if (s.reached) return `Meta de ${year} alcançada. Balanço definitivo, comparado com o valor anual inteiro.`;
      return `Faltaram ${formatInteger(s.remaining)} ${unitFor(s.goalId, s.remaining)} para ${formatInteger(s.target)}. Balanço definitivo, sem margem.`;
    }
    if (s.reached) return 'Meta alcançada. O que vier a mais continua somando.';
    const abs = Math.abs(s.diff);
    const margin = `margem de ±${formatInteger(s.margin)}`;
    if (s.state === 'ahead') return `${formatNumber(abs)} ${unitFor(s.goalId, abs)} acima do esperado até ontem (${margin}).`;
    if (s.state === 'behind') return `${formatNumber(abs)} ${unitFor(s.goalId, abs)} abaixo do esperado até ontem (${margin}).`;
    return `Dentro da ${margin} em relação ao esperado até ontem.`;
  })();

  const projectionText = s.projection !== null
    ? `${formatInteger(s.projection)} ${g.unit}` // projeção sempre inteira
    : 'disponível após 14 dias';

  return html`
    <main class="screen detail">
      <header class="topbar">
        <div class="topbar-text">
          <button class="back-btn" onClick=${onBack}><${IconChevronLeft} />Progresso</button>
          <h1 class="title">${ctx.name(s.goalId)}</h1>
        </div>
        <div class="topbar-actions">
          <button class="icon-btn" aria-label="Configurações" onClick=${() => ctx.openSettings()}><${IconSettings} /></button>
        </div>
      </header>

      <section class="hero">
        <div class="hero-line">
          <span class="hero-num">${formatInteger(s.done)}</span>
          <span class="hero-of">de ${formatInteger(s.target)} ${g.unit}</span>
        </div>
        <div class="hero-meta">
          <span class="state state-${status.css}">${status.text}</span>
          <span class="muted small">${info.after ? balancePct(s) : pct(s.percent)} da meta</span>
        </div>
        <p class="hero-note">${diffText}</p>
      </section>

      <section class="card chart-card">
        <div class="chart-head">
          <div class="segmented" role="group" aria-label="Período do gráfico">
            ${[['year', 'Ano'], ['month', 'Mês'], ['week', 'Semana']].map(([v, label]) => html`
              <button aria-pressed=${view === v} onClick=${() => changeView(v)}>${label}</button>`)}
          </div>
          ${view !== 'year' && html`
            <div class="period-nav">
              <button class="week-arrow" aria-label="Período anterior" disabled=${!canPrev} onClick=${() => move(-1)}><${IconChevronLeft} /></button>
              <span class="period-label">${periodLabel}</span>
              <button class="week-arrow" aria-label="Próximo período" disabled=${!canNext} onClick=${() => move(1)}><${IconChevronRight} /></button>
            </div>`}
        </div>

        <div class="readout" aria-live="polite">
          ${shown === null
            ? html`<span class="readout-date">${info.before ? 'Ainda sem registros' : 'Toque no gráfico para ver um dia'}</span>`
            : html`
              <span class="readout-date">${shownIsToday ? 'Hoje' : formatDayMonth(shownDate)}</span>
              <span class="readout-values">
                <span><i class="dot-exp"></i>${shownIsToday ? 'Esperado até ontem' : 'Esperado'} ${formatNumber(shownExpected)}</span>
                ${shownReal !== null && html`
                  <span><i class="dot-real" style="background:${color}"></i>Realizado ${formatNumber(shownReal)}</span>
                  <span class="readout-diff">Diferença ${signed(shownReal - shownExpected)}</span>`}
              </span>`}
        </div>

        <${Burnup}
          from=${from}
          to=${to}
          expected=${expected}
          real=${real}
          lastIndex=${lastIndex}
          target=${s.target}
          absences=${absences}
          labels=${axisLabels(view, a, b, year)}
          state=${visualState(s)}
          picked=${picked}
          onPick=${setPicked}
          showTarget=${view === 'year'}
        />

        <div class="legend chart-legend">
          <span><i class="dashed"></i>Esperado</span>
          <span><i style="border-top-color:${color}"></i>Realizado</span>
          ${view === 'year' && html`<span><i class="dotted"></i>Meta</span>`}
          ${absences.some((i) => i >= from && i <= to) && html`<span><i class="band"></i>Ausência</span>`}
        </div>
      </section>

      <h2 class="section-label">Indicadores</h2>
      <div class="card list">
        <${Row} label="Realizado" value=${`${formatInteger(s.done)} ${unitFor(s.goalId, s.done)}`} hint=${s.doneToday ? `${formatInteger(s.doneToday)} hoje` : null} />
        <${Row} label="Esperado até ontem" value=${formatNumber(s.expected)} />
        <${Row} label="Diferença" value=${info.before ? '—' : signed(s.diff)} />
        <${Row} label="Restante" value=${formatInteger(s.remaining)} />
        <${Row} label="Concluído" value=${pct(s.percent)} />
        <${Row} label="Média semanal realizada" value=${s.weeklyAverage === null ? 'indisponível' : `${formatNumber(s.weeklyAverage)} por semana`} />
        <${Row} label="Média semanal necessária" value=${s.weeklyNeeded === null ? '—' : `${formatNumber(s.weeklyNeeded)} por semana`} />
        <${Row} label="Projeção para 31/12" value=${projectionText} />
        ${s.kind === 'work' && html`<${Row} label="Horas de trabalho focado" value=${formatDuration(Math.round(s.hours * 60))} />`}
      </div>

      ${s.unreachable && html`
        <${Note}>
          Mesmo concluindo todos os dias até 31/12, a meta de ${formatInteger(s.target)} não fecha mais:
          faltam ${formatInteger(s.target - s.doneUntilYesterday)} e restam ${formatInteger(info.remainingDays)} dias.
          Cada dia concluído continua contando no seu total.
        <//>`}

      ${s.kind === 'work' && html`
        <h2 class="section-label">Ritmo necessário</h2>
        <div class="card list">
          <${Row}
            label="Por dia útil, daqui em diante"
            value=${s.perWorkday === null ? '—' : formatNumber(s.perWorkday)}
            hint=${s.perWorkday !== null && s.aboveCapacity ? `Acima da capacidade planejada de ${config.pomodoro.dailyCapacity} por dia` : `Capacidade planejada: ${config.pomodoro.dailyCapacity} por dia`}
          />
          ${info.todayInYear && html`<${Row} label="Ainda cabem hoje no expediente" value=${`≈ ${formatInteger(s.capacityToday)}`} hint="Estimativa, sem contar o almoço" />`}
          <${Row} label="Capacidade até 31/12" value=${formatInteger(s.capacityTotal)} hint="Só o expediente planejado, de segunda a sexta" />
        </div>
        ${s.extraNeeded > 0 && html`
          <${Note}>
            Só com o expediente planejado, a meta não fecha: faltariam ${formatInteger(s.extraNeeded)} Pomodoros,
            que precisariam vir de fins de semana ou de fora do expediente.
          <//>`}
        ${info.remainingWorkdays === 0 && !s.reached && html`
          <${Note}>Não restam dias úteis no ano. Faltam ${formatInteger(s.remaining)} Pomodoros para a meta.<//>`}

        <${WorkStats} ctx=${ctx} config=${config} />`}

      <h2 class="section-label">Histórico</h2>
      <${GoalHistory} goalId=${s.goalId} year=${year} today=${now.date} days=${data.days} books=${data.books} />
    </main>
  `;
}
