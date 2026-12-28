// Ponto de partida do app: escolhe o banco (real ou demonstração), o relógio e desenha a tela.

import { html, render } from './vendor/preact-htm.js';
import { DB_NAMES, openStore, requestPersistence } from './core/db.js';
import { realClock, simulatedClock } from './core/clock.js';
import { getMode, DEMO_DEFAULT_DATE, DEMO_DEFAULT_MINUTES } from './core/mode.js';
import { seedDemoIfNeeded } from './core/demo-store.js';
import { App } from './ui/app.js';

async function start() {
  const root = document.getElementById('app');
  const mode = getMode();
  try {
    const store = await openStore(DB_NAMES[mode]);
    let clock = realClock;
    if (mode === 'demo') {
      await seedDemoIfNeeded(store);
      const date = await store.getPref('simDate', DEMO_DEFAULT_DATE);
      const minutes = await store.getPref('simMinutes', DEMO_DEFAULT_MINUTES);
      clock = simulatedClock(date, minutes);
    } else {
      requestPersistence();
    }
    document.body.classList.toggle('has-demo', mode === 'demo');
    render(html`<${App} mode=${mode} store=${store} clock=${clock} />`, root);
  } catch (err) {
    console.error(err);
    root.innerHTML = '<p style="padding:40px 24px;text-align:center">Não foi possível abrir os dados deste aparelho. Feche e abra o app de novo.</p>';
  }
  registerServiceWorker();
}

// Guarda o app no aparelho para funcionar sem internet.
// No computador de desenvolvimento (localhost) fica desligado, para as mudanças aparecerem na hora.
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (local && !new URLSearchParams(location.search).has('sw')) return;
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker:', err));
}

start();
