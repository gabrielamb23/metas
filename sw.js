// Guarda os arquivos do app no aparelho, para ele abrir sem internet.
// A cada nova versão publicada, o número abaixo muda e o aparelho baixa os arquivos novos.
// Os registros (IndexedDB) não são afetados por isto.

// --- Gerado por tools/preparar-publicacao.py: não editar à mão ---
const VERSION = 'd2a6f3af78';
const FILES = [
  './',
  'css/app.css',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'icons/icone-192.png',
  'icons/icone-512.png',
  'icons/icone.svg',
  'index.html',
  'js/core/backup.js',
  'js/core/books.js',
  'js/core/clock.js',
  'js/core/config.js',
  'js/core/csv.js',
  'js/core/dates.js',
  'js/core/db.js',
  'js/core/demo-data.js',
  'js/core/demo-store.js',
  'js/core/format.js',
  'js/core/images.js',
  'js/core/mode.js',
  'js/core/productivity.js',
  'js/core/progress.js',
  'js/core/records.js',
  'js/core/years.js',
  'js/main.js',
  'js/ui/absence.js',
  'js/ui/app.js',
  'js/ui/book-sheet.js',
  'js/ui/books.js',
  'js/ui/calendar.js',
  'js/ui/charts.js',
  'js/ui/common.js',
  'js/ui/cover.js',
  'js/ui/data.js',
  'js/ui/goal-detail.js',
  'js/ui/goal-history.js',
  'js/ui/icons.js',
  'js/ui/progress.js',
  'js/ui/settings.js',
  'js/ui/today.js',
  'js/ui/work-stats.js',
  'js/ui/year-sheet.js',
  'js/vendor/LICENSE-htm.txt',
  'js/vendor/preact-htm.js',
  'manifest.webmanifest',
];
// --- fim ---

const CACHE = `metas-${VERSION}`;

self.addEventListener('install', (event) => {
  // cache: 'reload' busca sempre do servidor, sem aproveitar cópias antigas do navegador.
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('metas-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request)),
  );
});
