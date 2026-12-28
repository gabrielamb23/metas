// Aba Progresso: resumo das metas; um toque abre a tela detalhada.

import { html, useState, useMemo, useEffect } from '../vendor/preact-htm.js';
import { TopBar } from './common.js';
import { Spark } from './charts.js';
import { GoalDetail } from './goal-detail.js';
import { configFor } from './data.js';
import { GOALS } from '../core/config.js';
import { allSummaries, expectedCurve, cumulative } from '../core/progress.js';
import { formatNumber, formatInteger } from '../core/format.js';

// "+4,1", "−22", "0"
export function signed(n) {
  const abs = Math.abs(n);
  const text = abs >= 10 ? formatInteger(abs) : formatNumber(abs);
  if (text === '0') return '0';
  return `${n > 0 ? '+' : '−'}${text}`;
}

// Etiqueta do estado de uma meta.
export function statusOf(summary) {
  if (summary.info.before) return { css: 'even', text: 'A começar' };
  if (summary.reached) return { css: 'ahead', text: 'Alcançada' };
  if (summary.state === 'ahead') return { css: 'ahead', text: `Adiantada ${signed(summary.diff)}` };
  if (summary.state === 'behind') return { css: 'behind', text: `Atrasada ${signed(summary.diff)}` };
  return { css: 'even', text: 'No ritmo' };
}

export function lastIndexOf(info) {
  if (info.todayInYear) return info.todayIndex;
  return info.after ? info.totalDays - 1 : -1;
}

export function goalMeta(goalId) {
  return GOALS.find((g) => g.id === goalId);
}

// Unidade no singular ou no plural ("0 dias", "1 dia", "1,4 dia", "2 dias").
export function unitFor(goalId, n) {
  const g = goalMeta(goalId);
  const abs = Math.abs(n);
  return abs >= 1 && abs < 2 ? g.unitOne : g.unit;
}

export function ProgressScreen({ ctx }) {
  const { now, data } = ctx;
  const [openGoal, setOpenGoal] = useState(null);
  const config = configFor(data.configs, now.date);

  const results = useMemo(
    () => allSummaries({ config, today: now.date, minutes: now.minutes, days: data.days, books: data.books }),
    [config, now.date, now.minutes, data.days, data.books],
  );
  const curves = useMemo(
    () => Object.fromEntries(config.activeGoals.map((id) => [id, expectedCurve(id, config)])),
    [config],
  );

  useEffect(() => window.scrollTo(0, 0), [openGoal]);

  const open = results.find((r) => r.summary.goalId === openGoal);
  if (open) {
    return html`<${GoalDetail} ctx=${ctx} config=${config} result=${open} expected=${curves[openGoal]} onBack=${() => setOpenGoal(null)} />`;
  }

  const before = results[0]?.summary.info.before;

  return html`
    <main class="screen">
      <${TopBar} eyebrow=${String(config.year)} title="Progresso" ctx=${ctx} />

      <div class="card list">
        ${results.map(({ counts, summary: s }) => {
          const g = goalMeta(s.goalId);
          const status = statusOf(s);
          return html`
            <button class="goal" onClick=${() => setOpenGoal(s.goalId)} aria-label=${`${g.name}: ${formatInteger(s.done)} de ${formatInteger(s.target)} ${g.unit}, ${status.text}`}>
              <span class="goal-text">
                <span class="goal-name">${g.name}</span>
                <span class="goal-value">${formatInteger(s.done)} de ${formatInteger(s.target)} ${g.unit}</span>
              </span>
              <${Spark}
                expected=${curves[s.goalId]}
                real=${cumulative(counts)}
                lastIndex=${lastIndexOf(s.info)}
                target=${s.target}
                state=${s.reached ? 'ahead' : s.state}
              />
              <span class="state state-${status.css}">${status.text}</span>
            </button>`;
        })}
      </div>

      <div class="legend">
        <span><i class="dashed"></i>Esperado</span>
        <span><i style="border-top-color:var(--text)"></i>Realizado</span>
      </div>
      <p class="progress-key">
        <span class="key-dot" style="background:var(--ahead)"></span>adiantada
        <span class="key-dot" style="background:var(--even)"></span>no ritmo (dentro da margem)
        <span class="key-dot" style="background:var(--behind)"></span>atrasada
      </p>

      ${before && html`
        <p class="preview-note">O acompanhamento começa em 1º de janeiro. Para ver os gráficos cheios, ligue o modo de demonstração nas configurações.</p>`}
    </main>
  `;
}
