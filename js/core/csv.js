// Planilhas (CSV) para abrir no Numbers ou no Excel: uma com os registros diários
// (hábitos, Pomodoros, qualidade da concentração e ausências) e outra com os livros.
// Separador ";" e acentos preservados, como o Excel em português espera.

import { DAILY_HABITS, QUALITY_FIELDS, ABSENCE_TYPES, displayName } from './config.js';
import { isDayRegistered, isHabitDone } from './records.js';
import { isoWeekday, WEEKDAY_NAMES } from './dates.js';
import { sortBooks } from './books.js';

const SEP = ';';
const BOM = '\uFEFF';

function cell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCSV(rows) {
  return BOM + rows.map((r) => r.map(cell).join(SEP)).join('\r\n') + '\r\n';
}

const QUALITY_HEADERS = {
  invalidados: 'Pomodoros invalidados',
  internas: 'Interrupções internas',
  externas: 'Interrupções externas',
  pausa_excedente: 'Pausa excedente (min)',
};

// Um dia por linha, só os dias registrados. Hábito: 1 = concluído, 0 = não concluído.
// Campos de número vazios continuam vazios (vazio é diferente de 0).
export function daysCSV(days, names = {}) {
  const header = [
    'Data',
    'Dia da semana',
    ...DAILY_HABITS.map((h) => displayName(h.id, names)),
    `${displayName('trabalho', names)} (Pomodoros)`,
    ...QUALITY_FIELDS.map((f) => QUALITY_HEADERS[f.id]),
    'Ausência',
    'Dia revisado',
  ];
  const list = [...(days instanceof Map ? days.values() : days)]
    .filter(isDayRegistered)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const rows = list.map((d) => [
    d.date,
    WEEKDAY_NAMES[isoWeekday(d.date) - 1],
    ...DAILY_HABITS.map((h) => (isHabitDone(d, h.id) ? 1 : 0)),
    d.pomodoros,
    ...QUALITY_FIELDS.map((f) => d.quality?.[f.id] ?? null),
    ABSENCE_TYPES.find((a) => a.id === d.absence)?.name ?? '',
    d.reviewed ? 'sim' : '',
  ]);
  return toCSV([header, ...rows]);
}

// Um livro por linha, em ordem de conclusão.
export function booksCSV(books) {
  const header = ['Nº', 'Título', 'Autor', 'Concluído em', 'Nota (estrelas)', 'Comentário'];
  const byYear = new Map();
  const rows = sortBooks(books).map((b) => {
    const y = b.finishedOn.slice(0, 4);
    const n = (byYear.get(y) ?? 0) + 1;
    byYear.set(y, n);
    return [n, b.title, b.author, b.finishedOn, b.rating ?? '', b.note ?? ''];
  });
  return toCSV([header, ...rows]);
}

export function csvFiles({ days, books, names, mode, today }) {
  const prefix = mode === 'demo' ? 'metas-demonstracao' : 'metas';
  const type = 'text/csv';
  return [
    new File([daysCSV(days, names)], `${prefix}-registros-${today}.csv`, { type }),
    new File([booksCSV(books)], `${prefix}-livros-${today}.csv`, { type }),
  ];
}
