// Aba Progresso — etapa 1: prévia do visual com valores de exemplo.
// Os cálculos de verdade chegam na etapa 3.

import { html } from '../vendor/preact-htm.js';
import { TopBar } from './common.js';
import { GOALS } from '../core/config.js';

// Valores de exemplo, só para mostrar o visual dos três estados.
const SAMPLE = {
  trabalho: { done: 812, target: 3654, diff: -22, curve: [0, .1, .18, .3, .37, .46, .52] },
  paginas_matinais: { done: 61, target: 250, diff: 4, curve: [0, .14, .3, .44, .6, .74, .9] },
  atividade_fisica: { done: 52, target: 220, diff: 0, curve: [0, .12, .27, .41, .55, .7, .84] },
  duolingo: { done: 80, target: 300, diff: 3, curve: [0, .15, .29, .45, .6, .76, .92] },
  pompoarismo: { done: 70, target: 300, diff: -6, curve: [0, .1, .2, .32, .42, .55, .66] },
  hidratacao: { done: 78, target: 300, diff: -1, curve: [0, .13, .27, .4, .54, .68, .8] },
  leitura: { done: 6, target: 24, diff: 1, curve: [0, .12, .12, .37, .5, .62, .87] },
};

const MARGIN = { trabalho: 14 };

function stateOf(goalId, diff) {
  const margin = MARGIN[goalId] ?? 1;
  if (diff > margin) return 'ahead';
  if (diff < -margin) return 'behind';
  return 'even';
}

const fmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

function stateLabel(state, diff) {
  const signed = `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${fmt.format(Math.abs(diff))}`;
  if (state === 'ahead') return `Adiantada ${signed}`;
  if (state === 'behind') return `Atrasada ${signed}`;
  return 'No ritmo';
}

// Mini Burnup: esperado tracejado (diagonal) e real contínuo.
function Spark({ curve, state }) {
  const w = 72;
  const h = 32;
  const pad = 3;
  const x = (i) => pad + (i / (curve.length - 1)) * (w - pad * 2);
  const y = (v) => h - pad - v * (h - pad * 2);
  const real = curve.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const end = curve.length - 1;
  const color = state === 'ahead' ? 'var(--ahead)' : state === 'behind' ? 'var(--behind)' : 'var(--even)';
  return html`
    <svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <path d="M${x(0)},${y(0)} L${x(end)},${y(.84)}" stroke="var(--text-3)" stroke-width="1.2" stroke-dasharray="3 3" fill="none" />
      <path d=${real} stroke=${color} stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx=${x(end)} cy=${y(curve[end])} r="2.6" fill=${color} />
    </svg>
  `;
}

export function ProgressScreen({ ctx }) {
  return html`
    <main class="screen">
      <${TopBar} eyebrow="2027" title="Progresso" ctx=${ctx} />

      <div class="card list">
        ${GOALS.map((g) => {
          const s = SAMPLE[g.id];
          const state = stateOf(g.id, s.diff);
          return html`
            <button class="goal">
              <span class="goal-text">
                <span class="goal-name" style="display:block">${g.name}</span>
                <span class="goal-value" style="display:block">${fmt.format(s.done)} de ${fmt.format(s.target)} ${g.unit}</span>
              </span>
              <${Spark} curve=${s.curve} state=${state} />
              <span class="state state-${state}">${stateLabel(state, s.diff)}</span>
            </button>`;
        })}
      </div>

      <div class="legend">
        <span><i class="dashed"></i>Esperado</span>
        <span><i style="border-top-color:var(--text)"></i>Realizado</span>
      </div>

      <p class="preview-note">Prévia do visual com valores de exemplo.</p>
    </main>
  `;
}
