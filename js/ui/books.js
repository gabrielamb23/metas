// Aba Livros — etapa 1: estado vazio. O cadastro de livros chega na etapa 4.

import { html } from '../vendor/preact-htm.js';
import { TopBar } from './common.js';
import { IconBooks, IconPlus } from './icons.js';

export function BooksScreen({ ctx }) {
  return html`
    <main class="screen">
      <${TopBar} eyebrow="2027" title="Livros" ctx=${ctx} />

      <div class="empty">
        <div class="empty-icon"><${IconBooks} /></div>
        <p class="empty-title">Nenhum livro ainda</p>
        <p class="muted small">Os livros que você concluir em 2027 aparecem aqui, em ordem de conclusão.</p>
        <button class="primary-btn" disabled><${IconPlus} />Adicionar livro</button>
      </div>
    </main>
  `;
}
