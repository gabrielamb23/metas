// Peças de tela usadas em mais de uma aba.

import { html, useEffect } from '../vendor/preact-htm.js';
import { IconSettings } from './icons.js';

export function TopBar({ eyebrow, title, ctx, onTitleClick, titleLabel, children }) {
  const heading = html`<h1 class="title">${title}</h1>`;
  return html`
    <header class="topbar">
      <div class="topbar-text">
        ${eyebrow && html`<p class="eyebrow">${eyebrow}</p>`}
        ${onTitleClick
          ? html`<button class="title-btn" aria-label=${titleLabel} onClick=${onTitleClick}>${heading}</button>`
          : heading}
      </div>
      <div class="topbar-actions">
        ${children}
        <button class="icon-btn" aria-label="Configurações" onClick=${() => ctx.openSettings()}>
          <${IconSettings} />
        </button>
      </div>
    </header>
  `;
}

// Folha que sobe da parte de baixo da tela.
export function Sheet({ title, onClose, children, label, closeLabel = 'OK' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('sheet-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
    };
  }, []);

  return html`
    <div class="sheet-backdrop" onClick=${onClose}></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-label=${label || title}>
      <div class="sheet-grip"></div>
      <div class="sheet-head">
        <h2 class="sheet-title">${title}</h2>
        <button class="text-btn" onClick=${onClose}>${closeLabel}</button>
      </div>
      ${children}
    </section>
  `;
}
