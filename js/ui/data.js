// Registros dos dias e configurações carregados na memória, com gravação automática.

import { useState, useEffect, useCallback, useRef } from '../vendor/preact-htm.js';
import { emptyDay, normalizeDay } from '../core/records.js';
import { saveBookRecord, deleteBookRecord } from '../core/books.js';

export function useAppData(store) {
  const [days, setDays] = useState(null); // Map "AAAA-MM-DD" → registro
  const [configs, setConfigs] = useState(null); // Map ano → configuração
  const [books, setBooks] = useState(null); // lista de livros concluídos
  const [names, setNames] = useState({}); // nomes de exibição editados { goalId: nome }
  const [lastBackupAt, setLastBackupAt] = useState(null); // data e hora do último backup (ISO)
  const latest = useRef(null); // sempre a versão mais recente, mesmo antes da tela redesenhar
  const booksRef = useRef(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      store.allDays(), store.allConfigs(), store.getAll('books'),
      store.getPref('displayNames', {}), store.getPref('lastBackupAt', null),
    ]).then(([dayList, cfgList, bookList, savedNames, savedBackup]) => {
      if (!alive) return;
      setNames(savedNames || {});
      setLastBackupAt(savedBackup);
      latest.current = new Map(dayList.map((d) => [d.date, normalizeDay(d)]));
      setDays(latest.current);
      setConfigs(new Map(cfgList.map((c) => [c.year, c])));
      booksRef.current = bookList;
      setBooks(bookList);
    });
    return () => {
      alive = false;
    };
  }, [store]);

  const persist = useCallback(
    async (list) => {
      try {
        await store.putMany('days', list);
      } catch (err) {
        console.error(err);
        alert('Não foi possível salvar. Tente de novo.');
      }
    },
    [store],
  );

  // Salva vários dias de uma vez (a tela muda na hora; o banco grava em seguida).
  const saveDays = useCallback(
    (list) => {
      const next = new Map(latest.current);
      for (const d of list) next.set(d.date, d);
      latest.current = next;
      setDays(next);
      return persist(list);
    },
    [persist],
  );

  // Altera um dia a partir da versão mais recente dele.
  const updateDay = useCallback(
    (date, change) => {
      const current = latest.current.get(date) ?? emptyDay(date);
      const next = change(current);
      if (next === current) return Promise.resolve();
      return saveDays([next]);
    },
    [saveDays],
  );

  // Grava um livro (e a capa, se mudou). cover: undefined = manter; null = tirar; Blob = nova.
  const saveBook = useCallback(
    async (book, cover) => {
      try {
        const saved = await saveBookRecord(store, book, cover);
        booksRef.current = [...booksRef.current.filter((b) => b.id !== saved.id), saved];
        setBooks(booksRef.current);
        return saved;
      } catch (err) {
        console.error(err);
        alert('Não foi possível salvar o livro. Tente de novo.');
        return null;
      }
    },
    [store],
  );

  const deleteBook = useCallback(
    async (id) => {
      try {
        await deleteBookRecord(store, id);
        booksRef.current = booksRef.current.filter((b) => b.id !== id);
        setBooks(booksRef.current);
        return true;
      } catch (err) {
        console.error(err);
        alert('Não foi possível excluir o livro. Tente de novo.');
        return false;
      }
    },
    [store],
  );

  // Nomes de exibição: vazio volta ao nome padrão.
  const saveNames = useCallback(
    async (next) => {
      const clean = {};
      for (const [id, v] of Object.entries(next)) if (v && v.trim()) clean[id] = v.trim().replace(/\s+/g, ' ');
      setNames(clean);
      await store.setPref('displayNames', clean);
    },
    [store],
  );

  const markBackup = useCallback(async () => {
    const when = new Date().toISOString();
    setLastBackupAt(when);
    await store.setPref('lastBackupAt', when);
  }, [store]);

  // Grava a configuração de um ano (criação ou ajuste do ano seguinte).
  const saveConfig = useCallback(
    async (cfg) => {
      await store.putConfig(cfg);
      setConfigs((prev) => new Map(prev).set(cfg.year, cfg));
    },
    [store],
  );

  return {
    days, configs, books, names, lastBackupAt,
    saveDays, updateDay, saveBook, deleteBook, saveNames, markBackup, saveConfig,
  };
}

// Configuração do ano da data; se o ano ainda não existir, usa a do ano mais recente anterior.
export { configForDate as configFor } from '../core/years.js';
