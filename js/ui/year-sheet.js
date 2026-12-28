// Metas e referências de um ano: só leitura para anos em andamento ou encerrados;
// formulário ao preparar o ano seguinte (ou ajustá-lo antes de começar).

import { html, useState } from '../vendor/preact-htm.js';
import { Sheet } from './common.js';
import { GOALS } from '../core/config.js';
import { formatInteger, formatNumber } from '../core/format.js';
import { formatClock, parseHHMM, weekdaysInYear } from '../core/dates.js';
import { validateYearConfig } from '../core/years.js';

const POMODORO_FIELDS = [
  { key: 'dailyReference', label: 'Referência diária', unit: 'Pomodoros por dia útil' },
  { key: 'weeklyReference', label: 'Referência semanal', unit: 'Pomodoros por semana' },
  { key: 'dailyCapacity', label: 'Capacidade diária', unit: 'Pomodoros no máximo por dia' },
];

const WORKDAY_FIELDS = [
  { key: 'start', label: 'Início' },
  { key: 'lunchStart', label: 'Início do almoço' },
  { key: 'lunchEnd', label: 'Fim do almoço' },
  { key: 'end', label: 'Fim' },
];

// Texto digitado → número (aceita vírgula). Vazio ou inválido → NaN, que a validação recusa.
function toNumber(text) {
  const t = String(text).trim().replace(',', '.');
  return t === '' ? NaN : Number(t);
}

function NumberInput({ value, onInput, label, decimal }) {
  return html`
    <input class="text-input year-input" type="text" inputmode=${decimal ? 'decimal' : 'numeric'}
      aria-label=${label} value=${value} onInput=${(e) => onInput(e.currentTarget.value)} />`;
}

function ValueRow({ label, hint, error, children }) {
  return html`
    <div class="year-row">
      <span class="year-row-text">
        <span class="year-row-label">${label}</span>
        ${hint && html`<span class="year-row-hint">${hint}</span>`}
        ${error && html`<span class="field-error">${error}</span>`}
      </span>
      <span class="year-row-value">${children}</span>
    </div>`;
}

// Só leitura.
export function YearView({ ctx, config, onClose, note }) {
  const unit = (g) => (g.id === 'trabalho' ? 'Pomodoros' : g.unit);
  return html`
    <${Sheet} title=${`Metas de ${config.year}`} onClose=${onClose}>
      ${note && html`<p class="row-hint year-note">${note}</p>`}
      <p class="section-label">Metas anuais</p>
      <div class="card">
        ${GOALS.map((g) => html`
          <${ValueRow} label=${ctx.name(g.id)}>${formatInteger(config.goals[g.id])} ${unit(g)}<//>`)}
      </div>
      <p class="section-label">Trabalho focado</p>
      <div class="card">
        ${POMODORO_FIELDS.map((f) => html`<${ValueRow} label=${f.label}>${config.pomodoro[f.key]}<//>`)}
      </div>
      <p class="section-label">Expediente</p>
      <div class="card">
        <${ValueRow} label="Início e fim">${formatClock(parseHHMM(config.workday.start))} às ${formatClock(parseHHMM(config.workday.end))}<//>
        <${ValueRow} label="Almoço">${formatClock(parseHHMM(config.workday.lunchStart))} às ${formatClock(parseHHMM(config.workday.lunchEnd))}<//>
      </div>
      <p class="section-label">Margens neutras</p>
      <div class="card">
        ${GOALS.map((g) => html`<${ValueRow} label=${ctx.name(g.id)}>± ${formatNumber(config.margins[g.id])}<//>`)}
      </div>
    <//>`;
}

// Formulário: cria o ano (draft vem do ano anterior) ou ajusta um ano que ainda não começou.
export function YearForm({ ctx, draft, isNew, onClose, onSaved }) {
  // Guarda o texto digitado de cada campo; os números só são lidos ao salvar.
  const [form, setForm] = useState(() => ({
    goals: Object.fromEntries(GOALS.map((g) => [g.id, String(draft.goals[g.id])])),
    margins: Object.fromEntries(GOALS.map((g) => [g.id, formatNumber(draft.margins[g.id])])),
    pomodoro: Object.fromEntries(POMODORO_FIELDS.map((f) => [f.key, String(draft.pomodoro[f.key])])),
    workday: { ...draft.workday },
  }));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (group, key, value) => setForm((f) => ({ ...f, [group]: { ...f[group], [key]: value } }));

  const config = {
    ...draft,
    goals: Object.fromEntries(GOALS.map((g) => [g.id, toNumber(form.goals[g.id])])),
    margins: Object.fromEntries(GOALS.map((g) => [g.id, toNumber(form.margins[g.id])])),
    pomodoro: { ...draft.pomodoro, ...Object.fromEntries(POMODORO_FIELDS.map((f) => [f.key, toNumber(form.pomodoro[f.key])])) },
    workday: { ...form.workday },
  };
  const check = validateYearConfig(config);
  const err = (key) => (tried ? check.errors[key] : null);

  const workdays = weekdaysInYear(draft.year);
  const daily = config.pomodoro.dailyReference;
  const suggested = Number.isInteger(daily) && daily > 0 ? workdays * daily : null;

  async function save() {
    setTried(true);
    if (!check.ok || busy) return;
    setBusy(true);
    await ctx.data.saveConfig({ ...config, createdAt: draft.createdAt ?? new Date().toISOString() });
    setBusy(false);
    onSaved?.();
  }

  const unit = (g) => (g.id === 'trabalho' ? 'Pomodoros' : g.unit);

  return html`
    <${Sheet} title=${isNew ? `Preparar ${draft.year}` : `Metas de ${draft.year}`} onClose=${onClose} closeLabel="Cancelar">
      <p class="row-hint year-note">
        ${isNew
          ? `Copiado de ${draft.year - 1}, com a meta de Pomodoros recalculada pelos dias úteis de ${draft.year}. Ajuste o que quiser antes de salvar. Os resultados dos anos anteriores não mudam.`
          : `Você pode ajustar até ${draft.year} começar. Depois, as metas ficam fixas até o fim do ano.`}
      </p>

      <p class="section-label">Metas anuais</p>
      <div class="card">
        ${GOALS.map((g) => html`
          <${ValueRow} label=${ctx.name(g.id)} error=${err(`goal.${g.id}`)}
            hint=${g.id === 'trabalho' && suggested !== null
              ? `${workdays} dias úteis × ${daily} = ${formatInteger(suggested)}`
              : unit(g)}>
            <${NumberInput} value=${form.goals[g.id]} label=${`Meta de ${ctx.name(g.id)}`} onInput=${(v) => set('goals', g.id, v)} />
          <//>`)}
        ${suggested !== null && toNumber(form.goals.trabalho) !== suggested && html`
          <div class="year-row">
            <button class="text-btn" onClick=${() => set('goals', 'trabalho', String(suggested))}>
              Usar ${formatInteger(suggested)} Pomodoros
            </button>
          </div>`}
      </div>

      <p class="section-label">Trabalho focado</p>
      <div class="card">
        ${POMODORO_FIELDS.map((f) => html`
          <${ValueRow} label=${f.label} hint=${f.unit} error=${err(`pomodoro.${f.key}`)}>
            <${NumberInput} value=${form.pomodoro[f.key]} label=${f.label} onInput=${(v) => set('pomodoro', f.key, v)} />
          <//>`)}
      </div>

      <p class="section-label">Expediente</p>
      <div class="card">
        ${WORKDAY_FIELDS.map((f) => html`
          <${ValueRow} label=${f.label}>
            <input class="field" type="time" aria-label=${f.label} value=${form.workday[f.key]}
              onInput=${(e) => set('workday', f.key, e.currentTarget.value)} />
          <//>`)}
      </div>
      ${err('workday') && html`<p class="field-error year-error">${err('workday')}</p>`}

      <p class="section-label">Margens neutras</p>
      <div class="card">
        ${GOALS.map((g) => html`
          <${ValueRow} label=${ctx.name(g.id)} hint=${`± ${unit(g)}`} error=${err(`margin.${g.id}`)}>
            <${NumberInput} decimal value=${form.margins[g.id]} label=${`Margem de ${ctx.name(g.id)}`} onInput=${(v) => set('margins', g.id, v)} />
          <//>`)}
      </div>

      ${tried && !check.ok && html`<p class="field-error year-error">Confira os campos marcados.</p>`}
      <button class="primary-btn wide" disabled=${busy} onClick=${save}>
        ${isNew ? `Criar ${draft.year}` : 'Salvar alterações'}
      </button>
    <//>`;
}
