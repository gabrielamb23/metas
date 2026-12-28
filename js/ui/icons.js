// Ícones de traço fino, desenhados à mão em SVG.
import { html } from '../vendor/preact-htm.js';

const base = (children) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${children}</svg>`;

export const IconToday = () => base(html`<circle cx="12" cy="12" r="8.5" /><path d="M8.2 12.3l2.6 2.6 5-5.4" />`);
export const IconProgress = () => base(html`<path d="M4 19.5h16" /><path d="M5 16l4.5-4.5 3.5 3 6-7" />`);
export const IconBooks = () => base(html`<path d="M5 4.5h5.5a1.5 1.5 0 0 1 1.5 1.5v14a2 2 0 0 0-2-2H5z" /><path d="M19 4.5h-5.5A1.5 1.5 0 0 0 12 6v14a2 2 0 0 1 2-2h5z" />`);
export const IconSettings = () => base(html`<circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />`);
export const IconMore = () => base(html`<circle cx="6" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="18" cy="12" r="1" fill="currentColor" />`);
export const IconPlus = () => base(html`<path d="M12 5v14M5 12h14" />`);
export const IconMinus = () => base(html`<path d="M5 12h14" />`);
export const IconChevronDown = () => base(html`<path d="M6 9l6 6 6-6" />`);
export const IconChevronRight = () => base(html`<path d="M9 6l6 6-6 6" />`);
export const IconClose = () => base(html`<path d="M7 7l10 10M17 7L7 17" />`);
export const IconChevronLeft = () => base(html`<path d="M15 6l-6 6 6 6" />`);

export const IconImage = () => base(html`<rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M20 16l-4.5-4.5L7 19" />`);

// Estrela da nota: cheia ou só o contorno.
export const Star = ({ filled }) => html`<svg viewBox="0 0 24 24" fill=${filled ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.8l2.5 5.2 5.6.7-4.1 3.9 1 5.6L12 16.5l-5 2.7 1-5.6-4.1-3.9 5.6-.7z" /></svg>`;

// Só o traço do "visto", usado dentro do círculo de hábito concluído.
export const CheckMark = () => html`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.4l3 3 6-6.6" /></svg>`;
