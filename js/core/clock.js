// O "agora" do app: data e hora no fuso de Brasília, seja qual for o fuso do aparelho.
// No modo de demonstração, o relógio é substituído por uma data e hora simuladas.

import { TIME_ZONE } from './dates.js';

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

// Converte um instante (Date) para { date: "AAAA-MM-DD", minutes } em Brasília.
export function brasiliaNow(instant = new Date()) {
  const parts = {};
  for (const p of formatter.formatToParts(instant)) parts[p.type] = p.value;
  const hour = Number(parts.hour) % 24;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: hour * 60 + Number(parts.minute),
  };
}

// Relógio real.
export const realClock = {
  simulated: false,
  now: () => brasiliaNow(),
};

// Relógio parado numa data e hora escolhidas (modo de demonstração).
export function simulatedClock(date, minutes) {
  return {
    simulated: true,
    now: () => ({ date, minutes }),
  };
}
