// Indicadores de produtividade do trabalho: quantidade e qualidade da concentração (especificação 6).

import { html, useState, useMemo } from '../vendor/preact-htm.js';
import { Bars } from './charts.js';
import { signed } from './progress.js';
import { workStats } from '../core/productivity.js';
import { formatNumber, formatInteger } from '../core/format.js';
import { parseISO, MONTH_NAMES } from '../core/dates.js';

const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const SHORT_MONTH = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
const pct = (x) => `${formatNumber(x * 100)}%`;
const NA = 'indisponível';
// Por que a taxa de interrupções está indisponível, quando o motivo é o campo "Invalidados".
const MISSING_INVALID = 'Precisa de "Invalidados" preenchido (mesmo que 0) nos dias com interrupções anotadas';

function periodName(p, unit) {
  const a = parseISO(p.start);
  const b = parseISO(p.end);
  if (unit === 'month') return MONTH_NAMES[a.m - 1].replace(/^./, (c) => c.toUpperCase());
  const range = a.m === b.m ? `${a.d} a ${b.d} de ${SHORT_MONTH[b.m - 1]}` : `${a.d} de ${SHORT_MONTH[a.m - 1]} a ${b.d} de ${SHORT_MONTH[b.m - 1]}`;
  return `Semana de ${range}`;
}

function barLabel(p, unit) {
  const a = parseISO(p.start);
  return unit === 'month' ? MONTH_INITIALS[a.m - 1] : `${a.d}/${a.m}`;
}

function Row({ label, value, hint }) {
  return html`
    <div class="row stat-row">
      <span class="row-label">${label}${hint && html`<span class="stat-hint">${hint}</span>`}</span>
      <span class="stat-value">${value}</span>
    </div>`;
}

function Compare({ label, data, previousName }) {
  if (!data) return null;
  if (data.length === 0) {
    return html`<${Row} label=${label} value="—" hint="A comparação começa amanhã, com os dias já encerrados" />`;
  }
  const days = `${data.length} ${data.length === 1 ? 'dia' : 'dias'}`;
  const hint = data.previous === null
    ? `Até ontem (${days}). Sem período anterior para comparar`
    : `Até ontem (${days}). ${previousName}, mesmos dias: ${formatInteger(data.previous)} (${signed(data.current - data.previous)})`;
  return html`<${Row} label=${label} value=${formatInteger(data.current)} hint=${hint} />`;
}

// Gráfico de barras com a leitura do período tocado logo acima.
function PeriodChart({ periods, unit, value, parts, reference, describe, empty }) {
  const [picked, setPicked] = useState(null);
  if (!periods.length) return html`<p class="chart-empty">${empty}</p>`;
  const index = picked !== null && picked < periods.length ? picked : periods.length - 1;
  const items = periods.map((p) => ({
    key: p.start,
    label: barLabel(p, unit),
    value: value(p),
    parts: parts ? parts(p) : undefined,
    reference: reference ? reference(p) : undefined,
  }));
  const p = periods[index];
  return html`
    <div class="readout">
      <span class="readout-date">${periodName(p, unit)}${p.current ? ' (em andamento)' : ''}</span>
      <span class="readout-values">${describe(p)}</span>
    </div>
    <${Bars} items=${items} picked=${picked} onPick=${setPicked} showReference=${Boolean(reference)} />
  `;
}

export function WorkStats({ ctx, config }) {
  const { now, data } = ctx;
  const [unit, setUnit] = useState('week');
  const stats = useMemo(() => workStats({ config, today: now.date, days: data.days }), [config, now.date, data.days]);
  const periods = unit === 'week' ? stats.weeks : stats.months;
  const q = stats.quality;
  const ref = config.pomodoro.dailyReference;
  const weekRef = config.pomodoro.weeklyReference;

  return html`
    <div class="section-head">
      <h2 class="section-label">Produtividade</h2>
      <div class="segmented" role="group" aria-label="Agrupar por">
        <button aria-pressed=${unit === 'week'} onClick=${() => setUnit('week')}>Semanas</button>
        <button aria-pressed=${unit === 'month'} onClick=${() => setUnit('month')}>Meses</button>
      </div>
    </div>

    <section class="card chart-card">
      <h3 class="card-title">Pomodoros por ${unit === 'week' ? 'semana' : 'mês'}</h3>
      <${PeriodChart}
        key=${unit + 'q'}
        periods=${periods}
        unit=${unit}
        value=${(p) => p.total}
        reference=${(p) => p.reference}
        describe=${(p) => html`<span>${formatInteger(p.total)} Pomodoros</span><span class="muted">referência ${formatInteger(p.reference)}</span>`}
        empty="Os gráficos aparecem a partir de 1º de janeiro."
      />
      <div class="legend chart-legend">
        <span><i class="bar-swatch"></i>Pomodoros</span>
        <span><i class="dashed"></i>Referência (${weekRef} numa semana completa)</span>
      </div>
    </section>

    <div class="card list">
      <${Row} label="Média por dia" value=${stats.averagePerDay === null ? NA : formatNumber(stats.averagePerDay)} hint="Só os dias encerrados" />
      <${Row} label=${`Aproveitamento da referência de ${ref}`} value=${stats.referenceUse === null ? NA : pct(stats.referenceUse)} hint="Pomodoros em dias úteis encerrados" />
      <${Row} label="Média em dias úteis" value=${stats.weekdayAverage === null ? NA : formatNumber(stats.weekdayAverage)} />
      <${Row} label="Média nos fins de semana" value=${stats.weekendAverage === null ? NA : formatNumber(stats.weekendAverage)} hint=${`${formatInteger(stats.weekendTotal)} no total`} />
      <${Compare} label="Esta semana" data=${stats.compareWeek} previousName="Semana anterior" />
      <${Compare} label="Este mês" data=${stats.compareMonth} previousName="Mês anterior" />
    </div>

    <h2 class="section-label">Qualidade da concentração</h2>
    <div class="card list">
      <${Row} label="Pomodoros invalidados" value=${q.invalid === null ? NA : formatInteger(q.invalid)} />
      <${Row} label="Taxa de conclusão" value=${q.completionRate === null ? NA : pct(q.completionRate)} hint="Concluídos ÷ (concluídos + invalidados)" />
      <${Row} label="Interrupções internas" value=${q.internal === null ? NA : formatInteger(q.internal)} />
      <${Row} label="Interrupções externas" value=${q.external === null ? NA : formatInteger(q.external)} />
      <${Row}
        label="A cada 10 Pomodoros iniciados"
        value=${q.per10 === null ? NA : formatNumber(q.per10)}
        hint=${q.per10 !== null
          ? `${formatNumber(q.per10Internal)} internas, ${formatNumber(q.per10External)} externas`
          : q.missingInvalid > 0 ? MISSING_INVALID : null}
      />
      <${Row} label="Pausa excedente" value=${q.pausePerDay === null ? NA : `${formatNumber(q.pausePerDay)} min por dia`} />
    </div>

    <section class="card chart-card">
      <h3 class="card-title">Interrupções a cada 10 Pomodoros iniciados</h3>
      <${PeriodChart}
        key=${unit + 'i'}
        periods=${periods}
        unit=${unit}
        value=${(p) => p.quality.per10}
        parts=${(p) => (p.quality.per10 === null ? [] : [
          { value: p.quality.per10Internal, color: 'var(--ink)' },
          { value: p.quality.per10External, color: 'var(--text-3)' },
        ])}
        describe=${(p) => (p.quality.per10 === null
          ? html`<span class="muted">${p.quality.missingInvalid > 0 ? MISSING_INVALID : 'Sem dados preenchidos'}</span>`
          : html`<span>${formatNumber(p.quality.per10)} no total</span><span class="muted">${formatNumber(p.quality.per10Internal)} internas, ${formatNumber(p.quality.per10External)} externas</span>`)}
        empty="Sem dados ainda."
      />
      <div class="legend chart-legend">
        <span><i class="bar-swatch"></i>Internas</span>
        <span><i class="bar-swatch light"></i>Externas</span>
      </div>
    </section>

    <section class="card chart-card">
      <h3 class="card-title">Pausa excedente média por dia</h3>
      <${PeriodChart}
        key=${unit + 'p'}
        periods=${periods}
        unit=${unit}
        value=${(p) => p.quality.pausePerDay}
        describe=${(p) => (p.quality.pausePerDay === null
          ? html`<span class="muted">Sem dados preenchidos</span>`
          : html`<span>${formatNumber(p.quality.pausePerDay)} min por dia</span><span class="muted">${p.quality.pauseDays} ${p.quality.pauseDays === 1 ? 'dia preenchido' : 'dias preenchidos'}</span>`)}
        empty="Sem dados ainda."
      />
    </section>

    <p class="note">Estes indicadores usam só os dias em que os campos foram preenchidos: campo vazio não conta como zero. Servem para conhecer seu ritmo, não são novas metas.</p>
  `;
}
