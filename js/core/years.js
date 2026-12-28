// Anos acompanhados: qual ano mostrar, balanço definitivo e criação do ano seguinte (seção 9).

import { GOAL_IDS, FIRST_YEAR } from './config.js';
import { daysInYear, firstDayOfYear, lastDayOfYear, weekdaysInYear, yearOf, parseHHMM } from './dates.js';
import { dailyCounts } from './progress.js';

// Configuração que vale numa data: a do próprio ano ou, se ainda não existir, a do último ano anterior.
export function configForDate(configs, date) {
  const year = yearOf(date);
  if (configs.has(year)) return configs.get(year);
  const years = [...configs.keys()].filter((y) => y <= year).sort((a, b) => b - a);
  return configs.get(years[0] ?? Math.min(...configs.keys()));
}

// Anos que o seletor da aba Progresso oferece (todos os configurados), do mais antigo ao mais novo.
export function selectableYears(configs) {
  return [...configs.keys()].sort((a, b) => a - b);
}

// Anos da aba Livros: os já começados (configurados ou não), até o ano do calendário.
export function bookYears(configs, today) {
  const current = Math.max(FIRST_YEAR, yearOf(today));
  const years = new Set([...configs.keys()].filter((y) => y <= current));
  years.add(current);
  return [...years].sort((a, b) => a - b);
}

export function yearEnded(year, today) {
  return today > lastDayOfYear(year);
}

// A partir de 1º de dezembro do último ano configurado, o app oferece criar o seguinte.
export function nextYearOffer(configs, today) {
  const last = Math.max(...configs.keys());
  if (today < `${last}-12-01`) return null;
  return last + 1;
}

// Um ano criado pelo app pode ser ajustado até começar. O de 2027 veio da especificação e não muda.
export function canEditYear(year, today) {
  return year > FIRST_YEAR && today < firstDayOfYear(year);
}

// Rascunho do ano seguinte: cópia do anterior, com a meta de Pomodoros recalculada pelos dias úteis.
export function draftNextYear(previous, year) {
  const copy = JSON.parse(JSON.stringify(previous));
  copy.year = year;
  copy.goals.trabalho = weekdaysInYear(year) * copy.pomodoro.dailyReference;
  delete copy.createdAt;
  return copy;
}

// Confere um ano antes de gravar. Devolve { ok, errors: { campo: mensagem } }.
export function validateYearConfig(cfg) {
  const errors = {};
  const total = daysInYear(cfg.year);
  for (const id of GOAL_IDS) {
    const v = cfg.goals[id];
    if (!Number.isInteger(v) || v < 1) errors[`goal.${id}`] = 'Use um número inteiro maior que zero.';
    else if (id !== 'trabalho' && id !== 'leitura' && v > total) errors[`goal.${id}`] = `No máximo ${total} dias.`;
    const m = cfg.margins[id];
    if (typeof m !== 'number' || !Number.isFinite(m) || m < 0) errors[`margin.${id}`] = 'Use um número a partir de zero.';
  }
  const p = cfg.pomodoro;
  for (const key of ['dailyReference', 'weeklyReference', 'dailyCapacity']) {
    if (!Number.isInteger(p[key]) || p[key] < 1) errors[`pomodoro.${key}`] = 'Use um número inteiro maior que zero.';
  }
  const w = cfg.workday;
  const t = ['start', 'lunchStart', 'lunchEnd', 'end'].map((k) => parseHHMM(w[k]));
  if (t.some((x) => x === null || Number.isNaN(x))) errors.workday = 'Preencha todos os horários.';
  else if (!(t[0] < t[1] && t[1] <= t[2] && t[2] < t[3])) errors.workday = 'Os horários precisam estar em ordem: início, almoço e fim.';
  return { ok: Object.keys(errors).length === 0, errors };
}

// Balanço definitivo de um ano encerrado: cada meta contra o valor anual integral, sem margem.
// A porcentagem nunca arredonda para cima até 100% quando a meta não foi alcançada.
export function finalBalance({ config, days, books }) {
  return config.activeGoals.map((goalId) => {
    const counts = dailyCounts(goalId, config.year, days, books);
    const done = counts.reduce((a, b) => a + b, 0);
    const target = config.goals[goalId];
    const reached = done >= target;
    const raw = (done / target) * 100;
    const percent = reached ? Math.round(raw * 10) / 10 : Math.floor(raw * 10) / 10;
    return { goalId, done, target, reached, percent, missing: Math.max(0, target - done), counts };
  });
}
