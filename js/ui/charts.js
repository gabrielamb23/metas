// Gráficos desenhados em SVG: mini Burnup, Burnup completo e barras por período.

import { html, useState, useRef, useLayoutEffect } from '../vendor/preact-htm.js';
import { formatNumber } from '../core/format.js';

const STATE_COLOR = { ahead: 'var(--ahead)', behind: 'var(--behind)', even: 'var(--even)' };
export const stateColor = (state) => STATE_COLOR[state] || 'var(--ink)';

// Largura real do elemento, para desenhar sem distorcer linhas e textos.
export function useWidth(initial = 320) {
  const ref = useRef(null);
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setWidth(Math.max(200, Math.round(el.clientWidth)));
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

const path = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

// ---------- Últimos 10 dias (resumo) ----------

// Hábitos: ponto cheio = concluído, ponto vazio = não concluído, traço = ausência, nada = pendente.
// Trabalho: uma barrinha por dia com os Pomodoros, linha na referência diária nos dias úteis,
// fins de semana em tom mais claro. Os dias começam da esquerda (em janeiro, a partir de 1º/1).
export const RECENT_W = 62;
export function RecentMarks({ marks, slots = 10, work = false, reference = 14 }) {
  const w = RECENT_W;
  const h = 28;
  const slot = w / slots;
  const cx = (i) => slot * i + slot / 2;
  if (!work) {
    return html`
      <svg class="spark recent" viewBox="0 0 ${w} ${h}" aria-hidden="true">
        ${marks.map((m, i) => {
          const x = cx(i);
          if (m.mark === 'done') return html`<circle cx=${x} cy=${h / 2} r="2.4" fill="var(--ink)" />`;
          if (m.mark === 'missed') return html`<circle cx=${x} cy=${h / 2} r="2" fill="none" stroke="var(--text-3)" stroke-width="1" />`;
          if (m.mark === 'absence') return html`<line x1=${x - 2.2} x2=${x + 2.2} y1=${h / 2} y2=${h / 2} stroke="var(--text-3)" stroke-width="1.2" stroke-linecap="round" />`;
          return null;
        })}
      </svg>`;
  }
  const base = h - 2;
  const maxP = Math.max(0, ...marks.map((m) => m.pomodoros ?? 0));
  // A linha da referência fica a uns 60% da altura: dias acima dela aparecem passando da linha.
  const top = Math.max(reference * 1.6, maxP * 1.1) || 1;
  const y = (v) => base - (v / top) * (base - 2);
  const bw = Math.min(4, slot - 2);
  return html`
    <svg class="spark recent" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      ${marks.map((m, i) => {
        const x = cx(i);
        const tone = m.weekend ? '.35' : '.75';
        if (m.pomodoros > 0) {
          return html`<rect x=${x - bw / 2} y=${y(m.pomodoros)} width=${bw} height=${base - y(m.pomodoros)} rx="1" fill="var(--ink)" opacity=${tone} />`;
        }
        if (m.pomodoros === 0) return html`<line x1=${x - bw / 2} x2=${x + bw / 2} y1=${base} y2=${base} stroke="var(--text-3)" stroke-width="1.2" />`;
        if (m.mark === 'absence') return html`<line x1=${x - 2.2} x2=${x + 2.2} y1=${h / 2} y2=${h / 2} stroke="var(--text-3)" stroke-width="1.2" stroke-linecap="round" />`;
        return null;
      })}
      ${marks.map((m, i) => !m.weekend && html`
        <line x1=${slot * i + 0.4} x2=${slot * (i + 1) - 0.4} y1=${y(reference)} y2=${y(reference)} stroke="var(--text-2)" stroke-width="0.8" opacity=".8" />`)}
    </svg>`;
}

// ---------- Mini Burnup (resumo) ----------

// Ano inteiro: esperado tracejado, real contínuo até hoje.
export function Spark({ expected, real, lastIndex, target, state }) {
  const w = 60;
  const h = 28;
  const pad = 3;
  const n = expected.length;
  const top = Math.max(target, lastIndex >= 0 ? real[lastIndex] : 0) || 1;
  const x = (k) => pad + (k / n) * (w - pad * 2); // k = 0 (início do ano) … n (fim)
  const y = (v) => h - pad - (v / top) * (h - pad * 2);
  const step = Math.max(1, Math.floor(n / 40));
  const exp = [[x(0), y(0)]];
  for (let i = step - 1; i < n; i += step) exp.push([x(i + 1), y(expected[i])]);
  exp.push([x(n), y(expected[n - 1])]);
  const rl = [[x(0), y(0)]];
  for (let i = step - 1; i < lastIndex; i += step) rl.push([x(i + 1), y(real[i])]);
  if (lastIndex >= 0) rl.push([x(lastIndex + 1), y(real[lastIndex])]);
  const color = stateColor(state);
  return html`
    <svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <path d=${path(exp)} stroke="var(--text-3)" stroke-width="1.2" stroke-dasharray="3 3" fill="none" />
      ${lastIndex >= 0 && html`
        <path d=${path(rl)} stroke=${color} stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx=${rl[rl.length - 1][0]} cy=${rl[rl.length - 1][1]} r="2.6" fill=${color} />`}
    </svg>
  `;
}

// ---------- Burnup completo ----------

// Escolhe marcas "redondas" para o eixo vertical.
function niceStep(range, ticks = 3) {
  const raw = range / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const norm = raw / mag;
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return nice * mag;
}

/*
  from, to: índices dos dias visíveis (inclusive).
  real: acumulado por dia; lastIndex: último dia com realizado (hoje), −1 se nenhum.
  labels: [{ k, text }] marcas do eixo horizontal (k = posição 0…n).
  onPick(index | null): dia sob o dedo.
*/
export function Burnup({ from, to, expected, real, lastIndex, target, absences, labels, state, picked, onPick, showTarget }) {
  const [ref, width] = useWidth();
  const height = 200;
  const left = 8;
  const right = 40; // espaço para os números do eixo vertical
  const topPad = 12;
  const bottom = 24;
  const n = to - from + 1;

  const startExpected = from > 0 ? expected[from - 1] : 0;
  const startReal = from > 0 ? real[from - 1] : 0;
  const showReal = lastIndex >= 0 && lastIndex >= from - 1;
  const realTo = Math.min(lastIndex, to);

  // Faixa de valores visíveis (no zoom, o eixo se ajusta ao período).
  const values = [startExpected, expected[to]];
  if (showReal) values.push(startReal, realTo >= 0 ? real[realTo] : 0);
  if (showTarget) values.push(target, 0);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 1) hi = lo + 1;
  const step = niceStep(hi - lo);
  lo = Math.max(0, Math.floor(lo / step) * step);
  hi = Math.ceil(hi / step) * step;

  const plotW = width - left - right;
  const plotH = height - topPad - bottom;
  const x = (k) => left + (k / n) * plotW;
  const y = (v) => topPad + plotH - ((v - lo) / (hi - lo)) * plotH;

  const exp = [[x(0), y(startExpected)]];
  for (let i = from; i <= to; i++) exp.push([x(i - from + 1), y(expected[i])]);

  let rl = null;
  if (showReal) {
    rl = [[x(0), y(startReal)]];
    for (let i = from; i <= realTo; i++) rl.push([x(i - from + 1), y(real[i])]);
  }

  const ticks = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v);

  const color = stateColor(state);

  const pick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const k = Math.floor(((e.clientX - rect.left - left) / plotW) * n);
    onPick(from + Math.max(0, Math.min(n - 1, k)));
  };

  const pickedK = picked !== null && picked >= from && picked <= to ? picked - from + 1 : null;

  return html`
    <div class="burnup" ref=${ref}>
      <svg
        width=${width}
        height=${height}
        viewBox="0 0 ${width} ${height}"
        role="img"
        aria-label="Gráfico acumulado: esperado, realizado e meta"
        onPointerDown=${(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); pick(e); }}
        onPointerMove=${(e) => e.buttons && pick(e)}
      >
        ${absences.filter((i) => i >= from && i <= to).map((i) => html`
          <rect x=${x(i - from)} y=${topPad} width=${Math.max(1, x(1) - x(0))} height=${plotH} fill="var(--surface-2)" />`)}

        ${ticks.map((v) => html`
          <line x1=${left} x2=${left + plotW} y1=${y(v)} y2=${y(v)} stroke="var(--line)" stroke-width="0.5" />
          <text x=${width - 4} y=${y(v) + 4} text-anchor="end" class="axis">${formatNumber(v)}</text>`)}

        ${showTarget && target >= lo && target <= hi && html`
          <line x1=${left} x2=${left + plotW} y1=${y(target)} y2=${y(target)} stroke="var(--text-2)" stroke-width="1.2" stroke-dasharray="1 4" stroke-linecap="round" />`}

        <path d=${path(exp)} stroke="var(--text-3)" stroke-width="1.5" stroke-dasharray="5 4" fill="none" />

        ${rl && html`
          <path d=${path(rl)} stroke=${color} stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx=${rl[rl.length - 1][0]} cy=${rl[rl.length - 1][1]} r="3.5" fill=${color} />`}

        ${labels.map((l) => html`<text x=${x(l.k)} y=${height - 6} text-anchor=${l.anchor || 'middle'} class="axis">${l.text}</text>`)}

        ${pickedK !== null && html`
          <line x1=${x(pickedK)} x2=${x(pickedK)} y1=${topPad} y2=${topPad + plotH} stroke="var(--text-2)" stroke-width="1" />
          <circle cx=${x(pickedK)} cy=${y(expected[picked])} r="3" fill="var(--surface)" stroke="var(--text-3)" stroke-width="1.5" />
          ${picked <= lastIndex && html`<circle cx=${x(pickedK)} cy=${y(real[picked])} r="3.5" fill=${color} />`}`}
      </svg>
    </div>
  `;
}

// ---------- Barras por período ----------

/*
  items: [{ key, label, value (ou null), parts?: [{ value, color }], reference? }]
  picked, onPick: barra selecionada.
*/
export function Bars({ items, picked, onPick, showReference }) {
  const [ref, width] = useWidth();
  const height = 150;
  const left = 4;
  const right = 34;
  const topPad = 10;
  const bottom = 20;
  const plotW = width - left - right;
  const plotH = height - topPad - bottom;
  const n = Math.max(1, items.length);
  const maxValue = Math.max(1, ...items.map((it) => it.value ?? 0), ...(showReference ? items.map((it) => it.reference ?? 0) : []));
  const step = niceStep(maxValue, 2);
  const hi = Math.ceil(maxValue / step) * step;
  const slot = plotW / n;
  const barW = Math.max(2, Math.min(28, slot * 0.62));
  const y = (v) => topPad + plotH - (v / hi) * plotH;
  const ticks = [];
  for (let v = 0; v <= hi + 1e-9; v += step) ticks.push(v);
  const labelEvery = n > 20 ? Math.ceil(n / 6) : n > 8 ? 2 : 1;

  const pick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const k = Math.floor((e.clientX - rect.left - left) / slot);
    onPick(Math.max(0, Math.min(n - 1, k)));
  };

  return html`
    <div class="bars" ref=${ref}>
      <svg
        width=${width}
        height=${height}
        viewBox="0 0 ${width} ${height}"
        role="img"
        aria-label="Gráfico de barras por período"
        onPointerDown=${(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); pick(e); }}
        onPointerMove=${(e) => e.buttons && pick(e)}
      >
        ${ticks.map((v) => html`
          <line x1=${left} x2=${left + plotW} y1=${y(v)} y2=${y(v)} stroke="var(--line)" stroke-width="0.5" />
          <text x=${width - 4} y=${y(v) + 4} text-anchor="end" class="axis">${formatNumber(v)}</text>`)}
        ${items.map((it, k) => {
          const cx = left + slot * k + slot / 2;
          const dim = picked !== null && picked !== k;
          const parts = it.parts || (it.value !== null ? [{ value: it.value, color: 'var(--ink)' }] : []);
          let acc = 0;
          return html`
            <g opacity=${dim ? 0.35 : 1}>
              ${parts.map((p) => {
                const y0 = y(acc);
                acc += p.value;
                const y1 = y(acc);
                return html`<rect x=${cx - barW / 2} y=${y1} width=${barW} height=${Math.max(0, y0 - y1)} rx=${Math.min(3, barW / 3)} fill=${p.color} />`;
              })}
              ${showReference && it.reference ? html`
                <line x1=${cx - barW / 2 - 2} x2=${cx + barW / 2 + 2} y1=${y(it.reference)} y2=${y(it.reference)} stroke="var(--text-2)" stroke-width="1.2" stroke-dasharray="2 2" />` : null}
              ${k % labelEvery === 0 && html`<text x=${cx} y=${height - 5} text-anchor="middle" class="axis">${it.label}</text>`}
            </g>`;
        })}
      </svg>
    </div>
  `;
}
