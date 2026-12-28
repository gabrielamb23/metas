// Livros concluídos (especificação, seção 7): regras, indicadores e gravação.
// Cada livro: { id, title, author, finishedOn, rating (1–5 ou null), note (ou null), coverId (ou null), createdAt }

import { STORES } from './db.js';
import { firstDayOfYear, lastDayOfYear, isValidISO, diffDays, daysInYear, yearOf, parseISO } from './dates.js';
import { FIRST_DAY } from './records.js';

export function newBookId() {
  if (globalThis.crypto?.randomUUID) return `livro-${crypto.randomUUID()}`;
  return `livro-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// Datas aceitas para a conclusão: dentro do ano acompanhado, nunca no futuro.
export function finishBounds(year, today) {
  const first = firstDayOfYear(year) < FIRST_DAY ? FIRST_DAY : firstDayOfYear(year);
  const last = lastDayOfYear(year) < today ? lastDayOfYear(year) : today;
  return { min: first, max: last, possible: first <= last };
}

const clean = (text) => (typeof text === 'string' ? text.trim().replace(/\s+/g, ' ') : '');

// Confere o formulário. Devolve { ok, errors, value }.
export function validateBook(input, year, today) {
  const errors = {};
  const title = clean(input.title);
  const author = clean(input.author);
  const note = typeof input.note === 'string' && input.note.trim() ? input.note.trim() : null;
  const { min, max } = finishBounds(year, today);

  if (!title) errors.title = 'Escreva o título.';
  if (!author) errors.author = 'Escreva o nome do autor.';
  if (!isValidISO(input.finishedOn)) errors.finishedOn = 'Escolha a data de conclusão.';
  else if (input.finishedOn > today) errors.finishedOn = 'A data não pode estar no futuro.';
  else if (input.finishedOn < min || input.finishedOn > max) errors.finishedOn = `A data precisa estar em ${year}.`;

  let rating = input.rating ?? null;
  if (rating !== null && !(Number.isInteger(rating) && rating >= 1 && rating <= 5)) {
    errors.rating = 'A nota vai de 1 a 5 estrelas.';
    rating = null;
  }

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    value: ok
      ? {
        id: input.id || newBookId(),
        title,
        author,
        finishedOn: input.finishedOn,
        rating,
        note,
        coverId: input.coverId ?? null,
        createdAt: input.createdAt || new Date().toISOString(),
      }
      : null,
  };
}

// Ordem de conclusão; no mesmo dia, a ordem em que foram cadastrados.
export function sortBooks(list) {
  return [...list].sort((a, b) => {
    if (a.finishedOn !== b.finishedOn) return a.finishedOn < b.finishedOn ? -1 : 1;
    return (a.createdAt || '') < (b.createdAt || '') ? -1 : (a.createdAt || '') > (b.createdAt || '') ? 1 : 0;
  });
}

// Livros do ano que já foram concluídos até hoje (nada do futuro).
export function booksOfYear(list, year, today) {
  return sortBooks(list.filter((b) => b?.finishedOn && yearOf(b.finishedOn) === year && b.finishedOn <= today));
}

export function bookStats(list, year, today, target) {
  const books = booksOfYear(list, year, today);
  const first = firstDayOfYear(year);
  const last = lastDayOfYear(year);
  const count = books.length;

  const byMonth = new Array(12).fill(0);
  for (const b of books) byMonth[parseISO(b.finishedOn).m - 1] += 1;

  // Média mensal com os dias encerrados (até ontem), como as outras médias.
  // Só a partir de 1º de fevereiro, com pelo menos um mês encerrado: antes disso um livro
  // terminado nos primeiros dias daria médias absurdas (como 15 livros por mês).
  const closedDays = today <= first ? 0 : today > last ? daysInYear(year) : diffDays(first, today);
  const doneUntilYesterday = books.filter((b) => b.finishedOn < today).length;
  const averageFrom = `${year}-02-01`;
  const monthlyAverageWaiting = today < averageFrom;
  const monthlyAverage = monthlyAverageWaiting ? null : (doneUntilYesterday / closedDays) * (daysInYear(year) / 12);

  return {
    books,
    count,
    target,
    remaining: Math.max(0, target - count),
    percent: target > 0 ? count / target : 0,
    reached: count >= target,
    monthlyAverage,
    monthlyAverageWaiting,
    byMonth,
  };
}

// ---------- Gravação ----------

/*
  cover: undefined = manter a capa como está; null = tirar a capa; Blob = nova capa.
  Devolve o livro gravado.
*/
export async function saveBookRecord(store, book, cover) {
  const previous = await store.get(STORES.books, book.id);
  const oldCoverId = previous?.coverId ?? null;
  let coverId = cover === undefined ? (book.coverId ?? oldCoverId) : null;

  if (cover instanceof Blob) {
    // Nome sempre novo, mesmo trocando a capa duas vezes no mesmo instante.
    do {
      coverId = `capa-${book.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    } while (coverId === oldCoverId);
    await store.put(STORES.images, { id: coverId, blob: cover });
  }
  const saved = { ...book, coverId };
  await store.put(STORES.books, saved);
  // A capa antiga só sai depois que o livro novo já foi gravado.
  if (oldCoverId && oldCoverId !== coverId) await store.delete(STORES.images, oldCoverId);
  return saved;
}

export async function deleteBookRecord(store, id) {
  const previous = await store.get(STORES.books, id);
  await store.delete(STORES.books, id);
  if (previous?.coverId) await store.delete(STORES.images, previous.coverId);
}
