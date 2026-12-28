// Modo do app: real ou demonstração.
// A escolha fica guardada no aparelho; trocar de modo recarrega o app inteiro,
// o que garante que só um banco de dados fica aberto por vez.

const MODE_KEY = 'metas.modo';

export const DEMO_DEFAULT_DATE = '2027-06-15';
export const DEMO_DEFAULT_MINUTES = 10 * 60;

export function getMode() {
  try {
    return localStorage.getItem(MODE_KEY) === 'demo' ? 'demo' : 'real';
  } catch {
    return 'real';
  }
}

export function switchMode(mode) {
  localStorage.setItem(MODE_KEY, mode === 'demo' ? 'demo' : 'real');
  location.reload();
}

const THEME_KEY = 'metas.tema';

export function getTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : 'auto';
  } catch {
    return 'auto';
  }
}

export function setTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
  document.documentElement.dataset.theme = theme;
}
