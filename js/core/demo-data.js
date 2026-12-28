// Dados de exemplo inventados, usados só no modo de demonstração.
// Sempre os mesmos (sorteio com semente fixa), para os testes darem o mesmo resultado.

import { DAILY_HABITS } from './config.js';
import { eachDay, firstDayOfYear, lastDayOfYear, isWeekday, addDays } from './dates.js';
import { emptyDay } from './records.js';

// Gerador de números pseudoaleatórios com semente (mulberry32).
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HABIT_CHANCE = {
  paginas_matinais: 0.72,
  atividade_fisica: 0.62,
  duolingo: 0.84,
  pompoarismo: 0.82,
  hidratacao: 0.85,
};

function absencesFor(year) {
  const map = new Map();
  const range = (from, days, type) => {
    for (let i = 0; i < days; i++) map.set(addDays(from, i), type);
  };
  range(`${year}-02-08`, 2, 'folga'); // carnaval
  range(`${year}-04-19`, 2, 'doenca');
  range(`${year}-07-12`, 12, 'ferias');
  range(`${year}-09-24`, 1, 'outro');
  range(`${year}-12-20`, 12, 'ferias');
  return map;
}

export const DEMO_BOOKS = [
  ['Dom Casmurro', 'Machado de Assis'],
  ['A hora da estrela', 'Clarice Lispector'],
  ['Vidas secas', 'Graciliano Ramos'],
  ['O alienista', 'Machado de Assis'],
  ['Grande sertão: veredas', 'João Guimarães Rosa'],
  ['Memórias póstumas de Brás Cubas', 'Machado de Assis'],
  ['Capitães da areia', 'Jorge Amado'],
  ['O cortiço', 'Aluísio Azevedo'],
  ['Iracema', 'José de Alencar'],
  ['Quincas Borba', 'Machado de Assis'],
  ['Triste fim de Policarpo Quaresma', 'Lima Barreto'],
  ['Senhora', 'José de Alencar'],
  ['A paixão segundo G.H.', 'Clarice Lispector'],
  ['São Bernardo', 'Graciliano Ramos'],
  ['Macunaíma', 'Mário de Andrade'],
  ['O ateneu', 'Raul Pompeia'],
  ['Laços de família', 'Clarice Lispector'],
  ['Esaú e Jacó', 'Machado de Assis'],
  ['Menino de engenho', 'José Lins do Rego'],
  ['Fogo morto', 'José Lins do Rego'],
  ['Terras do sem-fim', 'Jorge Amado'],
  ['O tempo e o vento', 'Erico Verissimo'],
];

// Um ano inteiro de registros de exemplo.
export function generateDemoYear(year, seed = 2027) {
  const rand = seeded(seed);
  const absences = absencesFor(year);
  const days = [];

  for (const date of eachDay(firstDayOfYear(year), lastDayOfYear(year))) {
    const day = emptyDay(date);
    const absence = absences.get(date) || null;
    day.absence = absence;
    const r = rand();

    // ~3% dos dias ficam sem nenhum registro (pendentes), fora das ausências.
    if (!absence && r < 0.03) {
      days.push(day);
      continue;
    }

    const lazy = absence ? 0.45 : 1; // em ausências, menos hábitos
    for (const h of DAILY_HABITS) {
      if (rand() < HABIT_CHANCE[h.id] * lazy) day.habits[h.id] = true;
    }

    if (isWeekday(date) && !absence) {
      // Dia útil: entre 6 e 16 Pomodoros, mais concentrado perto de 12.
      day.pomodoros = Math.min(16, Math.max(6, Math.round(12 + (rand() + rand() + rand() - 1.5) * 4)));
      if (rand() < 0.65) {
        day.quality = {
          invalidados: Math.floor(rand() * 3),
          internas: Math.floor(rand() * 8),
          externas: Math.floor(rand() * 5),
          pausa_excedente: rand() < 0.75 ? Math.floor(rand() * 30) : null, // às vezes só parte preenchida
        };
      }
    } else if (!absence && rand() < 0.15) {
      day.pomodoros = 1 + Math.floor(rand() * 4); // trabalho excepcional no fim de semana
    }

    if (!absence && Object.keys(day.habits).length === 0 && day.pomodoros === null) day.reviewed = true;
    days.push(day);
  }

  // Cerca de 22 livros espalhados pelo ano.
  const books = [];
  let date = `${year}-01-09`;
  DEMO_BOOKS.forEach(([title, author], i) => {
    date = addDays(date, 12 + Math.floor(rand() * 8));
    if (date > lastDayOfYear(year)) return;
    books.push({
      id: `demo-${i + 1}`,
      title,
      author,
      finishedOn: date,
      rating: rand() < 0.8 ? 3 + Math.floor(rand() * 3) : null,
      note: null,
      coverId: null,
    });
  });

  return { days, books };
}
