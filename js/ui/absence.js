// Folha de ausências: marcar um dia ou um período (inclusive no futuro) e remover.
// Ausências são só informativas: não mudam metas nem cálculos.

import { html, useState } from '../vendor/preact-htm.js';
import { Sheet } from './common.js';
import { ABSENCE_TYPES } from '../core/config.js';
import { addDays, diffDays, eachDay, formatDayMonth, formatShort, isValidISO } from '../core/dates.js';
import { canMarkAbsence, emptyDay, setAbsence } from '../core/records.js';

const nameOf = (id) => ABSENCE_TYPES.find((a) => a.id === id)?.name ?? '';

// Dias seguidos com a mesma ausência ao redor da data.
export function absenceRun(days, date) {
  const type = days.get(date)?.absence;
  if (!type) return null;
  let from = date;
  let to = date;
  while (days.get(addDays(from, -1))?.absence === type) from = addDays(from, -1);
  while (days.get(addDays(to, 1))?.absence === type) to = addDays(to, 1);
  return { type, from, to };
}

export function AbsenceSheet({ date, today, days, saveDays, onClose }) {
  const current = days.get(date)?.absence ?? null;
  const run = absenceRun(days, date);
  const limit = `${Number(today.slice(0, 4)) + 1}-12-31`;

  const [type, setType] = useState(current ?? 'ferias');
  const [from, setFrom] = useState(run ? run.from : date);
  const [to, setTo] = useState(run ? run.to : date);

  const valid = isValidISO(from) && isValidISO(to) && from <= to
    && canMarkAbsence(from, today) && canMarkAbsence(to, today) && diffDays(from, to) <= 366;
  const count = valid ? diffDays(from, to) + 1 : 0;

  const write = (dates, value) => {
    const list = dates.map((d) => setAbsence(days.get(d) ?? emptyDay(d), value));
    saveDays(list);
    onClose();
  };

  return html`
    <${Sheet} title="Ausência" onClose=${onClose}>
      ${current && html`
        <div class="card absence-current">
          <div class="row">
            <span class="row-label">
              <strong>${nameOf(current)}</strong>
              <span class="small muted" style="display:block">
                ${run.from === run.to ? formatDayMonth(run.from) : `${formatShort(run.from)} a ${formatShort(run.to)}`}
              </span>
            </span>
          </div>
          <div class="row">
            <button class="row-btn danger" onClick=${() => write([date], null)}>Remover deste dia</button>
          </div>
          ${run.from !== run.to && html`
            <div class="row">
              <button class="row-btn danger" onClick=${() => write(eachDay(run.from, run.to), null)}>
                Remover o período todo (${diffDays(run.from, run.to) + 1} dias)
              </button>
            </div>`}
        </div>`}

      <p class="section-label">${current ? 'Alterar' : 'Marcar ausência'}</p>
      <div class="card">
        ${ABSENCE_TYPES.map((a) => html`
          <button class="row choice" role="radio" aria-checked=${type === a.id} aria-label=${a.name} onClick=${() => setType(a.id)}>
            <span class="row-label">${a.name}</span>
            <span class="radio"></span>
          </button>`)}
      </div>

      <div class="card" style="margin-top:12px">
        <div class="row">
          <span class="row-label">De</span>
          <input class="field" type="date" min="2027-01-01" max=${limit} value=${from}
            onInput=${(e) => { const v = e.currentTarget.value; setFrom(v); if (v > to) setTo(v); }} />
        </div>
        <div class="row">
          <span class="row-label">Até</span>
          <input class="field" type="date" min=${from} max=${limit} value=${to} onInput=${(e) => setTo(e.currentTarget.value)} />
        </div>
      </div>
      <p class="row-hint">
        Ausências servem só para entender o histórico. Não mudam suas metas e não impedem registrar hábitos.
      </p>

      <button class="primary-btn wide" disabled=${!valid} onClick=${() => write(eachDay(from, to), type)}>
        ${count > 1 ? `Marcar ${count} dias` : 'Marcar 1 dia'}
      </button>
    <//>
  `;
}
