// Folha para adicionar, editar ou excluir um livro.

import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { Sheet } from './common.js';
import { Cover } from './cover.js';
import { Star, IconImage } from './icons.js';
import { validateBook, finishBounds } from '../core/books.js';
import { compressCover } from '../core/images.js';

export function BookSheet({ ctx, year, book, onClose }) {
  const { now, data, store } = ctx;
  const isNew = !book;
  const bounds = finishBounds(year, now.date);
  const [form, setForm] = useState(() => ({
    id: book?.id,
    createdAt: book?.createdAt,
    coverId: book?.coverId ?? null,
    title: book?.title ?? '',
    author: book?.author ?? '',
    finishedOn: book?.finishedOn ?? bounds.max,
    rating: book?.rating ?? null,
    note: book?.note ?? '',
  }));
  // cover: undefined = manter; null = tirar; Blob = nova
  const [cover, setCover] = useState(undefined);
  const [preview, setPreview] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.currentTarget.value }));
  const check = validateBook(form, year, now.date);
  const errors = tried ? check.errors : {};

  const pickCover = async (e) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    setPreparing(true);
    try {
      const blob = await compressCover(file);
      setCover(blob);
      setPreview(URL.createObjectURL(blob));
    } catch (err) {
      alert(err.message || 'Não foi possível usar esta imagem.');
    } finally {
      setPreparing(false);
    }
  };

  const removeCover = () => {
    setCover(null);
    setPreview(null);
  };

  const hasCover = cover instanceof Blob || (cover === undefined && form.coverId);

  const save = async () => {
    setTried(true);
    if (!check.ok || saving || preparing) return;
    setSaving(true);
    const saved = await data.saveBook(check.value, cover);
    setSaving(false);
    if (saved) onClose();
  };

  const remove = async () => {
    if (!confirm(`Excluir "${book.title}"? Isso não pode ser desfeito.`)) return;
    if (await data.deleteBook(book.id)) onClose();
  };

  return html`
    <${Sheet} title=${isNew ? 'Novo livro' : 'Livro'} onClose=${onClose} closeLabel="Cancelar">
      <div class="book-form">
        <div class="cover-pick">
          <div class="cover-pick-img">
            <${Cover} store=${store} book=${{ ...form, coverId: cover === undefined ? form.coverId : null }} src=${preview} />
          </div>
          <div class="cover-pick-actions">
            <label class="pill-btn file-btn">
              <${IconImage} />${preparing ? 'Preparando…' : hasCover ? 'Trocar capa' : 'Escolher capa'}
              <input type="file" accept="image/*" onChange=${pickCover} disabled=${preparing} />
            </label>
            ${hasCover && html`<button class="pill-btn" onClick=${removeCover}>Tirar capa</button>`}
            <span class="field-hint">Opcional. A foto é reduzida para ocupar pouco espaço.</span>
          </div>
        </div>

        <label class="form-field">
          <span class="field-label">Título</span>
          <input class="text-input" value=${form.title} onInput=${set('title')} autocomplete="off" />
          ${errors.title && html`<span class="field-error">${errors.title}</span>`}
        </label>

        <label class="form-field">
          <span class="field-label">Autor</span>
          <input class="text-input" value=${form.author} onInput=${set('author')} autocomplete="off" />
          ${errors.author && html`<span class="field-error">${errors.author}</span>`}
        </label>

        <label class="form-field">
          <span class="field-label">Data de conclusão</span>
          <input class="text-input" type="date" value=${form.finishedOn} min=${bounds.min} max=${bounds.max} onInput=${set('finishedOn')} />
          ${errors.finishedOn && html`<span class="field-error">${errors.finishedOn}</span>`}
        </label>

        <div class="form-field">
          <span class="field-label">Nota <span class="field-optional">(opcional)</span></span>
          <div class="stars" role="radiogroup" aria-label="Nota de 1 a 5 estrelas">
            ${[1, 2, 3, 4, 5].map((n) => html`
              <button
                role="radio"
                aria-checked=${form.rating === n}
                aria-label=${`${n} ${n === 1 ? 'estrela' : 'estrelas'}`}
                class=${form.rating !== null && n <= form.rating ? 'is-on' : ''}
                onClick=${() => setForm((f) => ({ ...f, rating: f.rating === n ? null : n }))}
              ><${Star} filled=${form.rating !== null && n <= form.rating} /></button>`)}
            <span class="field-hint stars-hint">${form.rating === null ? 'Sem nota' : 'Toque de novo para tirar'}</span>
          </div>
        </div>

        <label class="form-field">
          <span class="field-label">Comentário ou reflexão <span class="field-optional">(opcional)</span></span>
          <textarea class="text-input text-area" rows="4" value=${form.note} onInput=${set('note')}></textarea>
        </label>

        <button class="primary-btn wide" disabled=${saving || preparing} onClick=${save}>
          ${isNew ? 'Salvar livro' : 'Salvar alterações'}
        </button>

        ${!isNew && html`
          <div class="card list danger-zone">
            <div class="row"><button class="row-btn danger" onClick=${remove}>Excluir livro</button></div>
          </div>`}
      </div>
    <//>
  `;
}
