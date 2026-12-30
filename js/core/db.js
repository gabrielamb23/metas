// Armazenamento no IndexedDB (banco de dados do navegador, dentro do aparelho).
// Os dados reais e os de demonstração ficam em bancos totalmente separados.

import { initialConfig2027 } from './config.js';

export const DB_NAMES = Object.freeze({
  real: 'metas-real',
  demo: 'metas-demo',
});

// Versão da estrutura do banco (tabelas). Sobe quando criarmos tabelas novas.
export const DB_VERSION = 1;

// Versão do formato dos registros. Sobe quando o formato mudar; o app converte os dados antigos.
export const DATA_FORMAT = 2;

// Converte configurações gravadas num formato antigo para o atual, sem apagar nada.
// Formato 2 (30/12/2026): meta de Páginas matinais de 2027 passou de 250 para 200 dias.
export function migrateConfigs(configs, fromFormat) {
  return configs.map((c) => {
    let cfg = c;
    if (fromFormat < 2 && cfg?.year === 2027 && cfg.goals?.paginas_matinais === 250) {
      cfg = { ...cfg, goals: { ...cfg.goals, paginas_matinais: 200 } };
    }
    return cfg;
  });
}

export const STORES = Object.freeze({
  config: 'config', // uma configuração por ano, chave = ano
  days: 'days', // um registro por data, chave = "AAAA-MM-DD"
  books: 'books', // livros concluídos, chave = id
  images: 'images', // capas dos livros, chave = id
  prefs: 'prefs', // preferências, chave = nome
});

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function openDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.config)) db.createObjectStore(STORES.config, { keyPath: 'year' });
      if (!db.objectStoreNames.contains(STORES.days)) db.createObjectStore(STORES.days, { keyPath: 'date' });
      if (!db.objectStoreNames.contains(STORES.books)) db.createObjectStore(STORES.books, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORES.images)) db.createObjectStore(STORES.images, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORES.prefs)) db.createObjectStore(STORES.prefs, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Banco de dados bloqueado por outra aba aberta.'));
  });
}

export function deleteDatabase(name) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

// Acesso organizado a um banco aberto.
export class Store {
  constructor(db, name) {
    this.db = db;
    this.name = name;
  }

  async #run(storeName, mode, fn) {
    const tx = this.db.transaction(storeName, mode);
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    const result = await promisify(fn(tx.objectStore(storeName)));
    await done;
    return result;
  }

  get(storeName, key) {
    return this.#run(storeName, 'readonly', (s) => s.get(key));
  }

  getAll(storeName) {
    return this.#run(storeName, 'readonly', (s) => s.getAll());
  }

  put(storeName, value) {
    return this.#run(storeName, 'readwrite', (s) => s.put(value));
  }

  delete(storeName, key) {
    return this.#run(storeName, 'readwrite', (s) => s.delete(key));
  }

  // Grava vários registros numa só operação (tudo ou nada).
  async putMany(storeName, values) {
    const tx = this.db.transaction(storeName, 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    const s = tx.objectStore(storeName);
    for (const v of values) s.put(v);
    await done;
  }

  clear(storeName) {
    return this.#run(storeName, 'readwrite', (s) => s.clear());
  }

  // Troca todo o conteúdo do banco numa só operação: ou grava tudo, ou não muda nada.
  // Usada pela importação de backup e por "Apagar todos os dados".
  async replaceAll({ configs = [], days = [], books = [], images = [], prefs = [] }) {
    const names = [STORES.config, STORES.days, STORES.books, STORES.images, STORES.prefs];
    const tx = this.db.transaction(names, 'readwrite');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Gravação cancelada.'));
    });
    const content = { [STORES.config]: configs, [STORES.days]: days, [STORES.books]: books, [STORES.images]: images, [STORES.prefs]: prefs };
    for (const name of names) {
      const s = tx.objectStore(name);
      s.clear();
      for (const v of content[name]) s.put(v);
    }
    await done;
  }

  // ----- Atalhos -----

  getDay(date) {
    return this.get(STORES.days, date);
  }

  putDay(day) {
    return this.put(STORES.days, day);
  }

  allDays() {
    return this.getAll(STORES.days);
  }

  getConfig(year) {
    return this.get(STORES.config, year);
  }

  putConfig(config) {
    return this.put(STORES.config, config);
  }

  allConfigs() {
    return this.getAll(STORES.config);
  }

  async getPref(key, fallback = null) {
    const row = await this.get(STORES.prefs, key);
    return row === undefined ? fallback : row.value;
  }

  setPref(key, value) {
    return this.put(STORES.prefs, { key, value });
  }

  close() {
    this.db.close();
  }
}

// Abre um banco e garante o conteúdo mínimo: a configuração de 2027 e a versão do formato.
export async function openStore(name) {
  const store = new Store(await openDatabase(name), name);
  if (!(await store.getConfig(2027))) await store.putConfig(initialConfig2027());
  const format = await store.getPref('dataFormat');
  if (format === null) {
    await store.setPref('dataFormat', DATA_FORMAT);
  } else if (format < DATA_FORMAT) {
    // Atualiza a configuração já gravada no aparelho. Registros, livros e capas não são tocados.
    for (const cfg of migrateConfigs(await store.getAll(STORES.config), format)) await store.putConfig(cfg);
    await store.setPref('dataFormat', DATA_FORMAT);
  }
  return store;
}

// Pede ao navegador para não apagar os dados quando faltar espaço.
export async function requestPersistence() {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
