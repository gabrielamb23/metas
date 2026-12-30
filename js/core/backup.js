// Backup completo em JSON: configurações, registros, livros, capas e preferências.
// Exportar, conferir um arquivo antes de importar, e importar substituindo tudo.

import { DATA_FORMAT, DB_NAMES, STORES, migrateConfigs } from './db.js';
import { GOAL_IDS, ABSENCE_TYPES, QUALITY_FIELDS } from './config.js';
import { normalizeDay, isDayRegistered } from './records.js';
import { isValidISO, diffDays, addDays } from './dates.js';

export const BACKUP_APP = 'metas';
export const BACKUP_KIND = 'backup-completo';

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function buildBackup(store, exportedAt = new Date()) {
  const [configs, days, books, images, prefs] = await Promise.all([
    store.getAll(STORES.config),
    store.getAll(STORES.days),
    store.getAll(STORES.books),
    store.getAll(STORES.images),
    store.getAll(STORES.prefs),
  ]);
  const encodedImages = [];
  for (const img of images) {
    encodedImages.push({ id: img.id, type: img.blob?.type ?? '', data: img.blob ? await blobToDataURL(img.blob) : null });
  }
  return {
    app: BACKUP_APP,
    kind: BACKUP_KIND,
    dataFormat: DATA_FORMAT,
    exportedAt: exportedAt.toISOString(),
    source: store.name,
    counts: { configs: configs.length, days: days.length, books: books.length, images: images.length },
    configs: configs.sort((a, b) => a.year - b.year),
    days: days.sort((a, b) => (a.date < b.date ? -1 : 1)),
    books,
    images: encodedImages,
    prefs: prefs.filter((p) => p.key !== 'lastBackupAt'),
  };
}

export function backupFileName(mode, today) {
  return mode === 'demo' ? `metas-demonstracao-backup-${today}.json` : `metas-backup-${today}.json`;
}

export function backupFile(backup, filename) {
  return new File([JSON.stringify(backup, null, 1)], filename, { type: 'application/json' });
}

// No iPhone abre a planilha de compartilhamento ("Salvar em Arquivos").
// Precisa ser chamada direto no toque, com o arquivo já pronto.
// Devolve true se o arquivo foi entregue, false se a pessoa cancelou.
export async function deliverFile(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return true;
    } catch (err) {
      if (err?.name === 'AbortError') return false;
      // Se o compartilhamento falhar por outro motivo, cai no download comum.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

// ---------- Importação ----------

// Preferências que viajam no backup. As demais são do aparelho (data do último backup,
// data simulada da demonstração) e continuam como estão.
const PORTABLE_PREFS = ['displayNames'];
const LOCAL_PREFS = ['lastBackupAt', 'simDate', 'simMinutes'];

const isCount = (v) => v === null || (Number.isInteger(v) && v >= 0);
const isPositiveInt = (v) => Number.isInteger(v) && v > 0;
const isTime = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isText = (v) => typeof v === 'string' && v.trim() !== '';

function checkConfig(c) {
  if (!c || !Number.isInteger(c.year) || c.year < 2000 || c.year > 2200) return 'ano inválido';
  if (!c.goals || GOAL_IDS.some((id) => !isPositiveInt(c.goals[id]))) return `metas de ${c.year} incompletas`;
  if (!c.margins || GOAL_IDS.some((id) => typeof c.margins[id] !== 'number' || c.margins[id] < 0)) return `margens de ${c.year} incompletas`;
  if (!Array.isArray(c.activeGoals)) return `hábitos ativos de ${c.year} ausentes`;
  const p = c.pomodoro || {};
  if (![p.minutes, p.dailyReference, p.weeklyReference, p.dailyCapacity].every(isPositiveInt)) return `referências de ${c.year} incompletas`;
  const w = c.workday || {};
  if (![w.start, w.lunchStart, w.lunchEnd, w.end].every(isTime)) return `expediente de ${c.year} incompleto`;
  return null;
}

function checkDay(d) {
  if (!d || !isValidISO(d.date)) return 'data inválida';
  if (!isCount(d.pomodoros ?? null)) return `Pomodoros inválidos em ${d.date}`;
  if (d.habits && (typeof d.habits !== 'object' || Object.values(d.habits).some((v) => typeof v !== 'boolean'))) return `hábitos inválidos em ${d.date}`;
  if (d.quality && QUALITY_FIELDS.some((f) => !isCount(d.quality[f.id] ?? null))) return `qualidade inválida em ${d.date}`;
  if (d.absence && !ABSENCE_TYPES.some((a) => a.id === d.absence)) return `ausência inválida em ${d.date}`;
  return null;
}

function checkBook(b) {
  if (!b || !isText(b.id)) return 'livro sem identificador';
  if (!isText(b.title) || !isText(b.author)) return 'livro sem título ou autor';
  if (!isValidISO(b.finishedOn)) return `data inválida no livro "${b.title}"`;
  if (b.rating !== null && b.rating !== undefined && !(Number.isInteger(b.rating) && b.rating >= 1 && b.rating <= 5)) return `nota inválida no livro "${b.title}"`;
  return null;
}

function checkImage(img) {
  if (!img || !isText(img.id)) return 'capa sem identificador';
  if (typeof img.data !== 'string' || !img.data.startsWith('data:')) return 'capa ilegível';
  return null;
}

// Lê o texto de um arquivo e confere tudo antes de importar.
// Devolve { ok, errors, summary, backup }. Nada é gravado aqui.
export function validateBackup(text) {
  let data;
  try {
    data = typeof text === 'string' ? JSON.parse(text) : text;
  } catch {
    return { ok: false, errors: ['Não foi possível ler o arquivo. Escolha um arquivo de backup do app (termina em .json).'] };
  }
  if (!data || data.app !== BACKUP_APP || data.kind !== BACKUP_KIND) {
    return { ok: false, errors: ['Este arquivo não é um backup do app Metas.'] };
  }
  if (!Number.isInteger(data.dataFormat) || data.dataFormat > DATA_FORMAT) {
    return { ok: false, errors: ['Este backup foi feito por uma versão mais nova do app. Feche e abra o app para atualizar e tente de novo.'] };
  }
  for (const key of ['configs', 'days', 'books', 'images']) {
    if (!Array.isArray(data[key])) return { ok: false, errors: ['O arquivo está incompleto: faltam partes do backup.'] };
  }

  const problems = [];
  const note = (p) => p && problems.push(p);
  if (data.configs.length === 0) problems.push('nenhuma configuração de ano');
  data.configs.forEach((c) => note(checkConfig(c)));
  data.days.forEach((d) => note(checkDay(d)));
  data.books.forEach((b) => note(checkBook(b)));
  data.images.forEach((i) => note(checkImage(i)));
  const dup = (list, key) => new Set(list.map((x) => x?.[key])).size !== list.length;
  if (dup(data.configs, 'year')) problems.push('anos repetidos');
  if (dup(data.days, 'date')) problems.push('dias repetidos');
  if (dup(data.books, 'id')) problems.push('livros repetidos');
  if (problems.length) {
    const shown = problems.slice(0, 3).join('; ');
    const more = problems.length > 3 ? ` (e mais ${problems.length - 3})` : '';
    return { ok: false, errors: [`O arquivo tem dados com problema: ${shown}${more}. Nada foi importado.`] };
  }

  const days = data.days.map((d) => normalizeDay(d));
  const registered = days.filter(isDayRegistered).map((d) => d.date).sort();
  const imageIds = new Set(data.images.map((i) => i.id));
  const summary = {
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : null,
    fromDemo: data.source === DB_NAMES.demo,
    years: data.configs.map((c) => c.year).sort((a, b) => a - b),
    registeredDays: registered.length,
    firstDate: registered[0] ?? null,
    lastDate: registered[registered.length - 1] ?? null,
    pomodoros: days.reduce((sum, d) => sum + (d.pomodoros ?? 0), 0),
    books: data.books.length,
    covers: data.books.filter((b) => b.coverId && imageIds.has(b.coverId)).length,
    lastRecord: lastRecordDate(days, data.books),
  };
  return { ok: true, errors: [], summary, backup: { ...data, days } };
}

// Último dia com algum registro: dia registrado ou livro concluído.
// Com "until", ignora o que vem depois (como férias já marcadas para o futuro).
export function lastRecordDate(days, books = [], until = null) {
  let last = null;
  const fits = (date) => !until || date <= until;
  for (const d of days instanceof Map ? days.values() : days) {
    if (isDayRegistered(d) && fits(d.date) && (!last || d.date > last)) last = d.date;
  }
  for (const b of books) if (b?.finishedOn && fits(b.finishedOn) && (!last || b.finishedOn > last)) last = b.finishedOn;
  return last;
}

// Ausências marcadas para depois de hoje que o backup não tem (e que a importação apagaria).
export function futureAbsencesLost(currentDays, backupDays, today) {
  const kept = new Set(backupDays.filter((d) => d.absence).map((d) => d.date));
  for (const d of currentDays instanceof Map ? currentDays.values() : currentDays) {
    if (d.absence && d.date > today && !kept.has(d.date)) return true;
  }
  return false;
}

// Importar um backup que termina antes dos dados atuais apaga os registros do intervalo.
// Devolve { currentLast, backupLast, lostFrom, lostTo } ou null se nada se perde no fim.
export function importLoss(currentLast, backupLast) {
  if (!currentLast) return null;
  if (backupLast && backupLast >= currentLast) return null;
  return {
    currentLast,
    backupLast,
    lostFrom: backupLast ? addDays(backupLast, 1) : null,
    lostTo: currentLast,
  };
}

function dataURLToBlob(url) {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(url);
  if (!m) throw new Error('Capa ilegível.');
  const type = m[1] || 'application/octet-stream';
  if (!m[2]) return new Blob([decodeURIComponent(m[3])], { type });
  const bin = atob(m[3]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

// Substitui todo o conteúdo do banco aberto pelo backup já conferido (tudo ou nada).
export async function restoreBackup(store, backup) {
  const images = backup.images.map((img) => ({ id: img.id, blob: dataURLToBlob(img.data) }));
  const imageIds = new Set(images.map((i) => i.id));
  const books = backup.books.map((b) => ({ ...b, coverId: b.coverId && imageIds.has(b.coverId) ? b.coverId : null }));

  const current = await store.getAll(STORES.prefs);
  const prefs = [
    ...(backup.prefs || []).filter((p) => p && PORTABLE_PREFS.includes(p.key)),
    ...current.filter((p) => LOCAL_PREFS.includes(p.key)),
    { key: 'dataFormat', value: DATA_FORMAT },
  ];
  if (store.name === DB_NAMES.demo) prefs.push({ key: 'demoSeeded', value: true });

  // Um backup feito numa versão antiga traz a configuração antiga: converte antes de gravar.
  const configs = migrateConfigs(backup.configs, backup.dataFormat);
  await store.replaceAll({ configs, days: backup.days, books, images, prefs });
}

// "Apagar todos os dados": volta ao começo, só com a configuração inicial.
export async function eraseAll(store, initialConfig) {
  const current = await store.getAll(STORES.prefs);
  const prefs = [
    ...current.filter((p) => ['simDate', 'simMinutes'].includes(p.key)),
    { key: 'dataFormat', value: DATA_FORMAT },
  ];
  if (store.name === DB_NAMES.demo) prefs.push({ key: 'demoSeeded', value: true });
  await store.replaceAll({ configs: [initialConfig], prefs });
}

// Lembrete discreto: 30 dias ou mais sem backup (contando do primeiro registro, se nunca houve backup).
export const BACKUP_REMINDER_DAYS = 30;

export function daysWithoutBackup({ lastBackupDate, firstRecordDate, today }) {
  const from = lastBackupDate ?? firstRecordDate;
  if (!from || from > today) return null;
  return diffDays(from, today);
}

export function needsBackupReminder(args) {
  const n = daysWithoutBackup(args);
  return n !== null && n >= BACKUP_REMINDER_DAYS;
}

// Vários arquivos de uma vez (as planilhas). No iPhone abre uma só planilha de compartilhamento.
export async function deliverFiles(files) {
  if (files.length === 1) return deliverFile(files[0]);
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, title: files[0].name });
      return true;
    } catch (err) {
      if (err?.name === 'AbortError') return false;
    }
  }
  for (const f of files) await deliverFile(f);
  return true;
}
