// Metas, hábitos e configuração de cada ano.
// Os identificadores nunca mudam; os nomes de exibição podem ser editados nas preferências.

// Hábitos diários, na ordem da aba Hoje.
export const DAILY_HABITS = [
  { id: 'paginas_matinais', name: 'Páginas matinais', criterion: '3 páginas à mão' },
  { id: 'atividade_fisica', name: 'Atividade física', criterion: 'Treino realizado' },
  // O trabalho focado fica nesta posição na aba Hoje, mas é um contador, não um hábito binário.
  { id: 'duolingo', name: 'Duolingo', criterion: 'Pelo menos 10 minutos' },
  { id: 'pompoarismo', name: 'Pompoarismo', criterion: '5 a 10 minutos' },
  { id: 'hidratacao', name: 'Hidratação', criterion: 'Pelo menos 2 litros' },
];

// Todas as metas, na ordem usada na aba Progresso.
export const GOALS = [
  { id: 'trabalho', name: 'Trabalho focado', unit: 'Pomodoros', unitOne: 'Pomodoro', kind: 'work' },
  { id: 'paginas_matinais', name: 'Páginas matinais', unit: 'dias', unitOne: 'dia', kind: 'daily' },
  { id: 'atividade_fisica', name: 'Atividade física', unit: 'treinos', unitOne: 'treino', kind: 'daily' },
  { id: 'duolingo', name: 'Duolingo', unit: 'dias', unitOne: 'dia', kind: 'daily' },
  { id: 'pompoarismo', name: 'Pompoarismo', unit: 'dias', unitOne: 'dia', kind: 'daily' },
  { id: 'hidratacao', name: 'Hidratação', unit: 'dias', unitOne: 'dia', kind: 'daily' },
  { id: 'leitura', name: 'Leitura', unit: 'livros', unitOne: 'livro', kind: 'books' },
];

export const GOAL_IDS = GOALS.map((g) => g.id);

export const ABSENCE_TYPES = [
  { id: 'ferias', name: 'Férias' },
  { id: 'folga', name: 'Folga planejada' },
  { id: 'doenca', name: 'Doença' },
  { id: 'outro', name: 'Outro compromisso' },
];

export const QUALITY_FIELDS = [
  { id: 'invalidados', name: 'Pomodoros invalidados ou abandonados' },
  { id: 'internas', name: 'Interrupções internas' },
  { id: 'externas', name: 'Interrupções externas' },
  { id: 'pausa_excedente', name: 'Tempo excedente das pausas (min)' },
];

// Primeiro ano acompanhado pelo app.
export const FIRST_YEAR = 2027;

// Configuração inicial de 2027, conforme a especificação.
export function initialConfig2027() {
  return {
    year: 2027,
    goals: {
      trabalho: 3654,
      atividade_fisica: 220,
      hidratacao: 300,
      paginas_matinais: 250,
      duolingo: 300,
      pompoarismo: 300,
      leitura: 24,
    },
    margins: {
      trabalho: 14,
      atividade_fisica: 1,
      hidratacao: 1,
      paginas_matinais: 1,
      duolingo: 1,
      pompoarismo: 1,
      leitura: 1,
    },
    activeGoals: [...GOAL_IDS],
    pomodoro: {
      minutes: 25,
      shortBreak: 5,
      dailyReference: 14,
      weeklyReference: 70,
      dailyCapacity: 15,
    },
    workday: {
      start: '08:00',
      lunchStart: '12:00',
      lunchEnd: '13:30',
      end: '18:00',
    },
  };
}

// Nome de exibição de uma meta, considerando os nomes editados pela usuária.
export function displayName(goalId, customNames = {}) {
  const custom = customNames[goalId];
  if (custom && custom.trim()) return custom.trim();
  return GOALS.find((g) => g.id === goalId)?.name ?? goalId;
}
