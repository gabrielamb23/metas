// Backup completo em JSON: configurações, registros, livros, capas e preferências.
// O formato já é o definitivo; a importação chega na etapa 5 e vai ler estes mesmos arquivos.

import { DATA_FORMAT, STORES } from './db.js';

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
