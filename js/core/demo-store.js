// Coloca, apaga ou recria os dados de exemplo — sempre e só no banco de demonstração.

import { DB_NAMES, STORES } from './db.js';
import { generateDemoYear } from './demo-data.js';

function assertDemo(store) {
  if (store.name !== DB_NAMES.demo && !store.name.startsWith('teste-')) {
    throw new Error('Dados de exemplo só podem ser gravados no banco de demonstração.');
  }
}

export async function seedDemoIfNeeded(store) {
  assertDemo(store);
  if (await store.getPref('demoSeeded', false)) return false;
  await fillDemo(store);
  return true;
}

export async function fillDemo(store) {
  assertDemo(store);
  const { days, books } = generateDemoYear(2027);
  await store.clear(STORES.days);
  await store.clear(STORES.books);
  await store.putMany(STORES.days, days);
  await store.putMany(STORES.books, books);
  await store.setPref('demoSeeded', true);
}

export async function clearDemo(store) {
  assertDemo(store);
  await store.clear(STORES.days);
  await store.clear(STORES.books);
  await store.clear(STORES.images);
  await store.setPref('demoSeeded', true); // não recriar sozinho
}
