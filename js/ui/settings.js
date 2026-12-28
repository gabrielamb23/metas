// Configurações: tema, modo de demonstração (com dados de exemplo) e armazenamento.
// Por enquanto o backup só exporta; a importação e os nomes dos hábitos chegam na etapa 5.

import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { getTheme, setTheme, switchMode } from '../core/mode.js';
import { formatShort, isValidISO, parseHHMM, toHHMM } from '../core/dates.js';
import { fillDemo, clearDemo } from '../core/demo-store.js';
import { buildBackup, backupFile, backupFileName, deliverFile } from '../core/backup.js';
import { brasiliaNow } from '../core/clock.js';
import { Sheet } from './common.js';

const THEMES = [
  { id: 'auto', label: 'Automático' },
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
];

function DemoDateTime({ ctx }) {
  const [date, setDate] = useState(ctx.now.date);
  const [time, setTime] = useState(toHHMM(ctx.now.minutes));
  const changed = date !== ctx.now.date || time !== toHHMM(ctx.now.minutes);
  const valid = isValidISO(date) && /^\d{2}:\d{2}$/.test(time);

  async function apply() {
    await ctx.store.setPref('simDate', date);
    await ctx.store.setPref('simMinutes', parseHHMM(time));
    location.reload();
  }

  return html`
    <div class="row">
      <span class="row-label">Data simulada</span>
      <input class="field" type="date" min="2026-12-01" max="2028-12-31" value=${date} onInput=${(e) => setDate(e.currentTarget.value)} />
    </div>
    <div class="row">
      <span class="row-label">Hora simulada</span>
      <input class="field" type="time" value=${time} onInput=${(e) => setTime(e.currentTarget.value)} />
    </div>
    ${changed && html`
      <div class="row">
        <span class="row-label"></span>
        <button class="text-btn" disabled=${!valid} onClick=${apply}>Aplicar</button>
      </div>`}
  `;
}

// Backup provisório (só exportação). O arquivo é montado ao abrir as configurações,
// para que o toque no botão abra direto a planilha de compartilhamento do iPhone.
function BackupSection({ ctx }) {
  const [file, setFile] = useState(null);
  const [last, setLast] = useState(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    ctx.store.getPref('lastBackupAt').then((v) => alive && setLast(v));
    buildBackup(ctx.store)
      .then((b) => alive && setFile(backupFile(b, backupFileName(ctx.mode, brasiliaNow().date))))
      .catch((err) => console.error(err));
    return () => {
      alive = false;
    };
  }, []);

  async function exportNow() {
    if (!file || busy) return;
    setBusy(true);
    const delivered = await deliverFile(file);
    if (delivered) {
      const when = new Date().toISOString();
      await ctx.store.setPref('lastBackupAt', when);
      setLast(when);
    }
    setBusy(false);
  }

  const lastText = last === undefined ? '…' : last ? formatShort(brasiliaNow(new Date(last)).date) : 'Nunca';

  return html`
    <p class="section-label">Backup</p>
    <div class="card">
      <div class="row">
        <span class="row-label">Último backup</span>
        <span class="muted small">${lastText}</span>
      </div>
      <div class="row">
        <button class="row-btn" disabled=${!file || busy} onClick=${exportNow}>
          ${file ? 'Exportar backup (JSON)' : 'Preparando backup…'}
        </button>
      </div>
    </div>
    <p class="row-hint">
      Salva tudo num arquivo: registros, configurações, livros e capas. No iPhone, escolha
      "Salvar em Arquivos" e depois uma pasta do iCloud Drive.
    </p>
  `;
}

export function SettingsSheet({ ctx, onClose }) {
  const [theme, setThemeState] = useState(getTheme());
  const [persisted, setPersisted] = useState(null);
  const demo = ctx.mode === 'demo';

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {});
  }, []);

  function chooseTheme(id) {
    setTheme(id);
    setThemeState(id);
  }

  async function refillDemo() {
    await fillDemo(ctx.store);
    location.reload();
  }

  async function emptyDemo() {
    if (!confirm('Apagar todos os dados de exemplo da demonstração? Seus registros reais não são afetados.')) return;
    await clearDemo(ctx.store);
    location.reload();
  }

  return html`
    <${Sheet} title="Configurações" onClose=${onClose}>
      <p class="section-label">Aparência</p>
      <div class="card">
        <div class="row">
          <span class="row-label">Tema</span>
          <div class="segmented" role="group" aria-label="Tema">
            ${THEMES.map((t) => html`
              <button aria-pressed=${theme === t.id} onClick=${() => chooseTheme(t.id)}>${t.label}</button>`)}
          </div>
        </div>
      </div>

      <${BackupSection} ctx=${ctx} />

      <p class="section-label">Modo de demonstração</p>
      <div class="card">
        <div class="row">
          <span class="row-label">Usar dados de demonstração</span>
          <button class="switch" role="switch" aria-checked=${demo} aria-label="Modo de demonstração"
            onClick=${() => switchMode(demo ? 'real' : 'demo')}></button>
        </div>
        ${demo && html`<${DemoDateTime} ctx=${ctx} />`}
        ${demo && html`
          <div class="row">
            <button class="row-btn" onClick=${refillDemo}>Recriar dados de exemplo</button>
          </div>
          <div class="row">
            <button class="row-btn danger" onClick=${emptyDemo}>Apagar dados de exemplo</button>
          </div>`}
      </div>
      <p class="row-hint">
        ${demo
          ? 'Tudo o que você fizer agora fica num banco separado. Seus registros reais não são tocados.'
          : 'Abre um banco separado, com data e hora simuladas e um ano de dados de exemplo, para conhecer o app. Seus registros reais não são tocados.'}
      </p>

      <p class="section-label">Armazenamento</p>
      <div class="card">
        <div class="row">
          <span class="row-label">Dados guardados só neste aparelho</span>
        </div>
        <div class="row">
          <span class="row-label">Proteção contra limpeza automática</span>
          <span class="muted small">${persisted === true ? 'Ativa' : persisted === false ? 'Não concedida' : '—'}</span>
        </div>
      </div>
    <//>
  `;
}
