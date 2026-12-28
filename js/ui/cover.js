// Capa de um livro: a foto guardada ou, sem foto, uma capa simples com o título.

import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { STORES } from '../core/db.js';

const urls = new Map(); // coverId → endereço temporário da imagem

export function useCover(store, coverId) {
  const [url, setUrl] = useState(coverId ? urls.get(coverId) ?? null : null);
  useEffect(() => {
    if (!coverId) {
      setUrl(null);
      return undefined;
    }
    if (urls.has(coverId)) {
      setUrl(urls.get(coverId));
      return undefined;
    }
    let alive = true;
    store.get(STORES.images, coverId).then((rec) => {
      if (!rec?.blob) return;
      const u = URL.createObjectURL(rec.blob);
      urls.set(coverId, u);
      if (alive) setUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [store, coverId]);
  return url;
}

// Tons discretos para as capas sem foto, escolhidos pelo título (sempre o mesmo para o mesmo livro).
const TONES = ['#D9CBB5', '#C9B8A3', '#BCC4B1', '#CDB8AB', '#BAC1C7', '#D6C6A5', '#C4B5C0'];

function toneFor(text) {
  let h = 0;
  for (const ch of text || '') h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

export function Cover({ store, book, src }) {
  const stored = useCover(store, src ? null : book.coverId);
  const url = src || stored;
  if (url) return html`<img class="cover" src=${url} alt="" />`;
  return html`
    <div class="cover cover-plain" style=${`background:${toneFor(book.title)}`} aria-hidden="true">
      <span class="cover-title">${book.title || 'Sem título'}</span>
      ${book.author && html`<span class="cover-author">${book.author}</span>`}
    </div>`;
}
