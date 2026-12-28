// Moldura do app: aviso do modo de demonstração, telas e barra de abas.

import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { IconToday, IconProgress, IconBooks } from './icons.js';
import { formatShort, formatClock } from '../core/dates.js';
import { useAppData } from './data.js';
import { TodayScreen } from './today.js';
import { ProgressScreen } from './progress.js';
import { BooksScreen } from './books.js';
import { SettingsSheet } from './settings.js';
import { displayName } from '../core/config.js';

const TABS = [
  { id: 'hoje', label: 'Hoje', Icon: IconToday },
  { id: 'progresso', label: 'Progresso', Icon: IconProgress },
  { id: 'livros', label: 'Livros', Icon: IconBooks },
];

// Relê o relógio a cada 30 segundos, para a virada do dia acontecer sem fechar o app.
function useNow(clock) {
  const [now, setNow] = useState(clock.now());
  useEffect(() => {
    if (clock.simulated) return undefined;
    const tick = () => {
      const n = clock.now();
      setNow((prev) => (prev.date === n.date && prev.minutes === n.minutes ? prev : n));
    };
    const id = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [clock]);
  return now;
}

export function App({ mode, store, clock }) {
  const [tab, setTab] = useState('hoje');
  const [settingsOpen, setSettingsOpen] = useState(false); // false ou { initial }
  const now = useNow(clock);
  const data = useAppData(store);
  const ctx = {
    mode, store, clock, now, data,
    name: (goalId) => displayName(goalId, data.names || {}),
    // initial: abrir direto numa folha (por exemplo, { kind: 'new', year: 2028 }).
    openSettings: (initial = null) => setSettingsOpen({ initial }),
  };

  useEffect(() => window.scrollTo(0, 0), [tab]);

  const ready = data.days && data.configs && data.books;

  return html`
    <div class="app">
      ${mode === 'demo' && html`
        <div class="demo-bar">
          <button onClick=${() => setSettingsOpen({ initial: null })}>
            Demonstração · ${formatShort(now.date)}, ${formatClock(now.minutes)}
          </button>
        </div>`}

      ${ready && tab === 'hoje' && html`<${TodayScreen} ctx=${ctx} />`}
      ${ready && tab === 'progresso' && html`<${ProgressScreen} ctx=${ctx} />`}
      ${ready && tab === 'livros' && html`<${BooksScreen} ctx=${ctx} />`}

      <nav class="tabbar" aria-label="Abas">
        <div class="tabbar-inner">
          ${TABS.map((t) => html`
            <button class="tab" aria-label=${t.label} aria-current=${tab === t.id ? 'page' : undefined} onClick=${() => setTab(t.id)}>
              <${t.Icon} />
              <span>${t.label}</span>
            </button>`)}
        </div>
      </nav>

      ${settingsOpen && html`<${SettingsSheet} ctx=${ctx} initial=${settingsOpen.initial} onClose=${() => setSettingsOpen(false)} />`}
    </div>
  `;
}
