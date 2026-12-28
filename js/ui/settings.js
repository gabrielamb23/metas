// Configurações: tema, nomes das metas, metas de cada ano, backup e planilhas,
// modo de demonstração e armazenamento.

import { html, useState, useEffect } from '../vendor/preact-htm.js';
import { getTheme, setTheme, switchMode } from '../core/mode.js';
import { formatShort, isValidISO, parseHHMM, toHHMM, parseISO } from '../core/dates.js';
import { fillDemo, clearDemo } from '../core/demo-store.js';
import {
  buildBackup, backupFile, backupFileName, deliverFile, deliverFiles, validateBackup, restoreBackup, eraseAll,
  lastRecordDate, importLoss, futureAbsencesLost,
} from '../core/backup.js';
import { csvFiles } from '../core/csv.js';
import { GOALS, initialConfig2027 } from '../core/config.js';
import { canEditYear, draftNextYear, nextYearOffer, selectableYears, yearEnded } from '../core/years.js';
import { formatInteger } from '../core/format.js';
import { brasiliaNow } from '../core/clock.js';
import { Sheet } from './common.js';
import { YearView, YearForm } from './year-sheet.js';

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
      <input class="field" type="date" min="2026-12-01" max="2029-12-31" value=${date} onInput=${(e) => setDate(e.currentTarget.value)} />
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

// Nomes de exibição: gravados ao sair do campo. Vazio volta ao nome padrão.
function NamesSection({ ctx }) {
  const { data } = ctx;
  const [draft, setDraft] = useState(() => Object.fromEntries(GOALS.map((g) => [g.id, data.names[g.id] ?? g.name])));
  const commit = () => data.saveNames(Object.fromEntries(Object.entries(draft).map(([id, v]) => [id, v.trim() === GOALS.find((g) => g.id === id).name ? '' : v])));

  return html`
    <p class="section-label">Nomes das metas</p>
    <div class="card">
      ${GOALS.map((g) => {
        const changed = draft[g.id].trim() !== '' && draft[g.id].trim() !== g.name;
        return html`
          <label class="row name-row">
            <input class="name-input" type="text" maxlength="40" placeholder=${g.name} aria-label=${`Nome de exibição de ${g.name}`}
              value=${draft[g.id]} onInput=${(e) => setDraft({ ...draft, [g.id]: e.currentTarget.value })}
              onBlur=${commit} onKeyDown=${(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            ${changed && html`<span class="name-default">padrão: ${g.name}</span>`}
          </label>`;
      })}
    </div>
    <p class="row-hint">Toque num nome para mudar. Muda só o que aparece nas telas: os registros e os cálculos continuam os mesmos. Apague o nome para voltar ao padrão.</p>
  `;
}

// Metas de cada ano: ver, preparar o ano seguinte e ajustá-lo antes de começar.
function YearsSection({ ctx, onOpen }) {
  const { data, now } = ctx;
  const years = selectableYears(data.configs);
  const offer = nextYearOffer(data.configs, now.date);
  const status = (y) => (yearEnded(y, now.date) ? 'encerrado' : now.date < `${y}-01-01` ? 'a começar' : 'em andamento');

  return html`
    <p class="section-label">Metas de cada ano</p>
    <div class="card">
      ${years.map((y) => html`
        <div class="row">
          <button class="row-btn row-split" onClick=${() => onOpen({ kind: canEditYear(y, now.date) ? 'edit' : 'view', year: y })}>
            <span>${y}</span>
            <span class="muted small">${status(y)} · ${canEditYear(y, now.date) ? 'Ajustar' : 'Ver metas'}</span>
          </button>
        </div>`)}
      ${offer && html`
        <div class="row">
          <button class="row-btn" onClick=${() => onOpen({ kind: 'new', year: offer })}>Preparar ${offer}</button>
        </div>`}
    </div>
    <p class="row-hint">
      Durante o ano, as metas, margens, referências e o expediente ficam fixos.
      ${offer ? ` Agora você já pode preparar ${offer}.` : ' A partir de 1º de dezembro, o app oferece preparar o ano seguinte.'}
    </p>
  `;
}

// Prepara o arquivo de backup assim que a tela abre, para o toque abrir direto
// a planilha de compartilhamento do iPhone (que precisa do arquivo já pronto).
function useBackupExport(ctx) {
  const { data, store, mode } = ctx;
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let alive = true;
    buildBackup(store)
      .then((b) => alive && setFile(backupFile(b, backupFileName(mode, brasiliaNow().date))))
      .catch((err) => console.error(err));
    return () => {
      alive = false;
    };
  }, []);

  async function exportNow() {
    if (!file || busy) return;
    setBusy(true);
    if (await deliverFile(file)) {
      await data.markBackup();
      setDone(true);
    }
    setBusy(false);
  }

  return { ready: Boolean(file), busy, done, exportNow };
}

// Backup completo (JSON), planilhas (CSV) e importação.
function BackupSection({ ctx, onImport }) {
  const { data, mode } = ctx;
  const { ready, busy, exportNow } = useBackupExport(ctx);

  async function exportCSV() {
    const files = csvFiles({ days: data.days, books: data.books, names: data.names, mode, today: brasiliaNow().date });
    await deliverFiles(files);
  }

  async function pickFile(e) {
    const picked = e.currentTarget.files?.[0];
    e.currentTarget.value = ''; // permite escolher o mesmo arquivo de novo
    if (!picked) return;
    let text = '';
    try {
      text = await picked.text();
    } catch {
      text = '';
    }
    onImport({ fileName: picked.name, result: validateBackup(text) });
  }

  const last = data.lastBackupAt;
  const lastText = last ? formatShort(brasiliaNow(new Date(last)).date) : 'Nunca';

  return html`
    <p class="section-label">Backup</p>
    <div class="card">
      <div class="row">
        <span class="row-label">Último backup</span>
        <span class="muted small">${lastText}</span>
      </div>
      <div class="row">
        <button class="row-btn" disabled=${!ready || busy} onClick=${exportNow}>
          ${ready ? 'Exportar backup (JSON)' : 'Preparando backup…'}
        </button>
      </div>
      <div class="row">
        <button class="row-btn" onClick=${exportCSV}>Exportar planilhas (CSV)</button>
      </div>
      <div class="row">
        <label class="row-btn file-btn">
          Importar backup…
          <input type="file" onChange=${pickFile} />
        </label>
      </div>
    </div>
    <p class="row-hint">
      O backup guarda tudo num arquivo: registros, metas, livros e capas. No iPhone, escolha
      "Salvar em Arquivos" e uma pasta do iCloud Drive. As planilhas abrem no Numbers ou no Excel:
      uma com os registros diários e outra com os livros.
    </p>
  `;
}

function formatExport(iso) {
  if (!iso) return 'data desconhecida';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'data desconhecida';
  return formatShort(brasiliaNow(d).date);
}

// "20/6", ou "20/6/2027" quando as datas do aviso são de anos diferentes.
function shortDates(...isos) {
  const sameYear = new Set(isos.filter(Boolean).map((d) => d.slice(0, 4))).size <= 1;
  return isos.map((iso) => {
    if (!iso) return '';
    const { y, m, d } = parseISO(iso);
    return sameYear ? `${d}/${m}` : `${d}/${m}/${y}`;
  });
}

function lossText(loss) {
  const [cur, bak, from, to] = shortDates(loss.currentLast, loss.backupLast, loss.lostFrom, loss.lostTo);
  if (!loss.backupLast) return `Seus dados vão até ${cur}, mas este backup não tem nenhum registro. Todos os seus registros atuais serão perdidos.`;
  return `Seus dados vão até ${cur}, mas este backup termina em ${bak}. Os registros de ${from} a ${to} serão perdidos.`;
}

// Resumo do arquivo escolhido e confirmação antes de substituir tudo.
function ImportSheet({ ctx, picked, onClose }) {
  const { result, fileName } = picked;
  const [busy, setBusy] = useState(false);
  const backupNow = useBackupExport(ctx);
  const s = result.summary;
  const today = ctx.now.date;
  const loss = result.ok ? importLoss(lastRecordDate(ctx.data.days, ctx.data.books, today), s.lastRecord) : null;
  const absencesLost = result.ok && futureAbsencesLost(ctx.data.days, result.backup.days, today);
  const target = ctx.mode === 'demo' ? 'os dados da demonstração' : 'todos os seus registros atuais';

  async function confirmImport() {
    if (busy) return;
    if (!confirm(`Substituir ${target} pelos dados deste backup? Isso não pode ser desfeito.`)) return;
    setBusy(true);
    try {
      await restoreBackup(ctx.store, result.backup);
      alert('Backup importado.');
      location.reload();
    } catch (err) {
      console.error(err);
      alert('Não foi possível importar. Nada foi alterado.');
      setBusy(false);
    }
  }

  if (!result.ok) {
    return html`
      <${Sheet} title="Importar backup" onClose=${onClose}>
        <p class="import-file muted small">${fileName}</p>
        <div class="card import-error">${result.errors.map((e) => html`<p>${e}</p>`)}</div>
        <p class="row-hint">Seus dados continuam como estavam.</p>
      <//>`;
  }

  const period = s.firstDate ? `${formatShort(s.firstDate)} a ${formatShort(s.lastDate)}` : 'sem registros';
  return html`
    <${Sheet} title="Importar backup" onClose=${onClose} closeLabel="Cancelar">
      <p class="import-file muted small">${fileName}</p>
      <div class="card">
        <div class="row"><span class="row-label">Feito em</span><span class="muted">${formatExport(s.exportedAt)}</span></div>
        <div class="row"><span class="row-label">Anos</span><span class="muted">${s.years.join(', ')}</span></div>
        <div class="row"><span class="row-label">Dias registrados</span><span class="muted">${formatInteger(s.registeredDays)}</span></div>
        <div class="row"><span class="row-label">Período</span><span class="muted">${period}</span></div>
        <div class="row"><span class="row-label">Pomodoros</span><span class="muted">${formatInteger(s.pomodoros)}</span></div>
        <div class="row"><span class="row-label">Livros</span><span class="muted">${formatInteger(s.books)} (${formatInteger(s.covers)} com capa)</span></div>
      </div>
      ${(loss || absencesLost) && html`
        <div class="card import-loss">
          ${loss && html`<p>${lossText(loss)}</p>`}
          ${absencesLost && html`<p>As ausências já marcadas para depois de hoje também serão perdidas.</p>`}
        </div>`}
      ${s.fromDemo && ctx.mode === 'real' && html`
        <p class="row-hint import-warning">Atenção: este backup veio do modo de demonstração, com dados de exemplo.</p>`}
      <p class="row-hint">Importar substitui ${target} pelo conteúdo deste arquivo.</p>
      <button class="secondary-btn wide" disabled=${!backupNow.ready || backupNow.busy} onClick=${backupNow.exportNow}>
        ${!backupNow.ready ? 'Preparando backup dos dados atuais…' : backupNow.done ? 'Dados atuais exportados ✓' : 'Exportar os dados atuais antes'}
      </button>
      <button class="primary-btn wide danger-btn" disabled=${busy} onClick=${confirmImport}>
        ${busy ? 'Importando…' : 'Substituir pelos dados do backup'}
      </button>
    <//>`;
}

export function SettingsSheet({ ctx, onClose, initial = null }) {
  const [theme, setThemeState] = useState(getTheme());
  const [persisted, setPersisted] = useState(null);
  const [sub, setSub] = useState(initial); // folha aberta por cima: ano ou importação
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

  async function eraseEverything() {
    if (!confirm('Apagar todos os seus registros, livros, capas e nomes editados? Isso não pode ser desfeito.')) return;
    if (!confirm('Tem certeza? Se ainda não fez, cancele e exporte um backup antes.')) return;
    await eraseAll(ctx.store, initialConfig2027());
    location.reload();
  }

  // Aberta direto de outra tela (como o convite do Progresso): fechar volta para lá.
  const back = initial ? onClose : () => setSub(null);
  if (sub?.kind === 'import') return html`<${ImportSheet} ctx=${ctx} picked=${sub} onClose=${back} />`;
  if (sub?.kind === 'view') return html`<${YearView} ctx=${ctx} config=${ctx.data.configs.get(sub.year)} onClose=${back} />`;
  if (sub?.kind === 'edit') {
    return html`<${YearForm} ctx=${ctx} draft=${ctx.data.configs.get(sub.year)} onClose=${back} onSaved=${back} />`;
  }
  if (sub?.kind === 'new') {
    const previous = ctx.data.configs.get(sub.year - 1) ?? ctx.data.configs.get(Math.max(...ctx.data.configs.keys()));
    return html`<${YearForm} ctx=${ctx} isNew draft=${draftNextYear(previous, sub.year)} onClose=${back} onSaved=${back} />`;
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

      <${BackupSection} ctx=${ctx} onImport=${(picked) => setSub({ kind: 'import', ...picked })} />

      <${NamesSection} ctx=${ctx} />

      <${YearsSection} ctx=${ctx} onOpen=${setSub} />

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
        ${!demo && html`
          <div class="row">
            <button class="row-btn danger" onClick=${eraseEverything}>Apagar todos os dados</button>
          </div>`}
      </div>
    <//>
  `;
}

