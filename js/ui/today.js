// Aba Hoje: registro dos hábitos do dia em poucos toques, com gravação automática.

import { html, useState, useEffect, useRef, useMemo } from '../vendor/preact-htm.js';
import { TopBar } from './common.js';
import { CheckMark, IconMinus, IconPlus, IconChevronDown, IconMore, IconClose } from './icons.js';
import { WeekStrip, CalendarSheet } from './calendar.js';
import { AbsenceSheet } from './absence.js';
import { configFor } from './data.js';
import { ABSENCE_TYPES, DAILY_HABITS, FIRST_YEAR, QUALITY_FIELDS } from '../core/config.js';
import {
  addDays, diffDays, firstDayOfYear, formatDayMonth, formatFull, isWeekday, isoWeekday, WEEKDAY_NAMES,
} from '../core/dates.js';
import {
  canRecord, emptyDay, isDayRegistered, isHabitDone, setPomodoros, setQuality, stepPomodoros,
  suggestZeroInvalid, toggleHabit, toggleReviewed,
} from '../core/records.js';
import { formatDuration } from '../core/format.js';
import { daysWithoutBackup, BACKUP_REMINDER_DAYS } from '../core/backup.js';
import { brasiliaNow } from '../core/clock.js';

// ---------- Lembrete de backup ----------

// Só nos dados reais, depois de 30 dias sem backup (ou desde o primeiro registro, se nunca houve).
function BackupReminder({ ctx }) {
  const { data, now } = ctx;
  const firstRecordDate = useMemo(() => {
    let first = null;
    for (const d of data.days.values()) if (isDayRegistered(d) && (!first || d.date < first)) first = d.date;
    return first;
  }, [data.days]);
  const lastBackupDate = data.lastBackupAt ? brasiliaNow(new Date(data.lastBackupAt)).date : null;
  const n = daysWithoutBackup({ lastBackupDate, firstRecordDate, today: now.date });
  if (n === null || n < BACKUP_REMINDER_DAYS) return null;
  return html`
    <button class="backup-reminder" onClick=${() => ctx.openSettings()}>
      ${lastBackupDate ? `Último backup há ${n} dias.` : 'Você ainda não fez nenhum backup.'} <u>Fazer backup</u>
    </button>`;
}

// ---------- Hábito ----------

function HabitRow({ habit, name, done, disabled, onToggle }) {
  return html`
    <button class="habit ${done ? 'done' : ''}" role="checkbox" aria-checked=${done} aria-label=${name}
      disabled=${disabled} onClick=${onToggle}>
      <span class="habit-text">
        <span class="habit-name">${name}</span>
        <span class="habit-crit">${habit.criterion}</span>
      </span>
      <span class="check"><${CheckMark} /></span>
    </button>
  `;
}

// ---------- Campo numérico (inteiros ≥ 0, vazio = não preenchido) ----------

function NumberField({ value, onCommit, label, className = 'field num-field', placeholder = '—', disabled, autoWidth }) {
  const [text, setText] = useState(value === null ? '' : String(value));
  const focused = useRef(false);
  // Atualiza o texto quando o valor muda por fora (botões + e −, troca de dia), mas não durante a digitação.
  useEffect(() => {
    if (!focused.current) setText(value === null ? '' : String(value));
  }, [value]);

  const commit = () => {
    focused.current = false;
    const clean = text.replace(/\D/g, '');
    const next = clean === '' ? null : Number(clean);
    setText(next === null ? '' : String(next));
    if (next !== value) onCommit(next);
  };

  const width = autoWidth ? `width:calc(${Math.max(1, (text || placeholder).length)}ch + 12px)` : '';

  return html`
    <input class=${className} type="text" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done"
      aria-label=${label} placeholder=${placeholder} value=${text} disabled=${disabled} style=${width}
      onFocus=${(e) => { focused.current = true; e.currentTarget.select(); }}
      onInput=${(e) => setText(e.currentTarget.value.replace(/\D/g, '').slice(0, 4))}
      onBlur=${commit}
      onKeyDown=${(e) => e.key === 'Enter' && e.currentTarget.blur()} />
  `;
}

// ---------- Qualidade da concentração ----------

const QUALITY_TEXT = {
  invalidados: ['Invalidados ou abandonados', 'Pomodoros que não contaram'],
  internas: ['Interrupções internas', 'Pensamentos, impulsos, distrações'],
  externas: ['Interrupções externas', 'Ligações, conversas, pedidos'],
  pausa_excedente: ['Pausas além do tempo', 'Total em minutos'],
};

function QualitySection({ day, onChange, disabled, isToday }) {
  const [open, setOpen] = useState(false);
  const filled = QUALITY_FIELDS.filter((f) => day.quality[f.id] !== null).length;
  // Atalho só sugerido: interrupções anotadas e "Invalidados" vazio. Nada é preenchido sem o toque.
  const showZeroShortcut = suggestZeroInvalid(day);

  return html`
    <button class="disclosure ${open ? 'is-open' : ''}" aria-expanded=${open} aria-label="Qualidade da concentração" disabled=${disabled} onClick=${() => setOpen(!open)}>
      <span>Qualidade da concentração</span>
      <span class="disclosure-side">
        ${filled > 0 && html`<span class="small">${filled} de 4</span>`}
        <${IconChevronDown} />
      </span>
    </button>
    ${open && html`
      <div class="quality">
        ${QUALITY_FIELDS.map((f) => {
          const value = day.quality[f.id];
          const [name, hint] = QUALITY_TEXT[f.id];
          return html`
            <div class="quality-row">
              <span class="quality-text">
                <span class="quality-name">${name}</span>
                <span class="quality-hint">${value === null ? 'Não preenchido' : hint}</span>
              </span>
              <${NumberField} value=${value} label=${name} onCommit=${(v) => onChange((d) => setQuality(d, f.id, v))} />
              <button class="clear-btn" aria-label=${`Deixar "${name}" não preenchido`}
                style=${value === null ? 'visibility:hidden' : ''} onClick=${() => onChange((d) => setQuality(d, f.id, null))}>
                <${IconClose} />
              </button>
            </div>
            ${f.id === 'invalidados' && showZeroShortcut && html`
              <button class="zero-shortcut" onClick=${() => onChange((d) => setQuality(d, 'invalidados', 0))}>
                Nenhum invalidado ${isToday ? 'hoje' : 'neste dia'}? <strong>Marcar 0</strong>
              </button>`}`;
        })}
        <p class="quality-note">Campo vazio é diferente de zero: deixe vazio quando não tiver anotado.</p>
      </div>`}
  `;
}

// ---------- Trabalho focado ----------

function PomodoroCard({ day, config, name, onChange, disabled, isToday }) {
  const reference = config.pomodoro.dailyReference;
  const weekday = isWeekday(day.date);
  const count = day.pomodoros ?? 0;
  const empty = day.pomodoros === null;

  return html`
    <div class="pomo">
      <div class="pomo-head">
        <span class="habit-name">${name}</span>
        <span class="small muted">Pomodoros</span>
      </div>
      <div class="pomo-main">
        <div class="pomo-value">
          <${NumberField} key=${day.date} value=${day.pomodoros} label="Pomodoros concluídos" className="pomo-input"
            placeholder="0" autoWidth disabled=${disabled} onCommit=${(v) => onChange((d) => setPomodoros(d, v))} />
          ${weekday && html`<span class="pomo-of">de ${reference}</span>`}
        </div>
        <div class="stepper">
          <button class="step" aria-label="Menos um Pomodoro" disabled=${disabled || (count === 0 && !empty)}
            onClick=${() => onChange((d) => stepPomodoros(d, -1))}><${IconMinus} /></button>
          <button class="step" aria-label="Mais um Pomodoro" disabled=${disabled}
            onClick=${() => onChange((d) => stepPomodoros(d, 1))}><${IconPlus} /></button>
        </div>
      </div>
      ${weekday && html`<div class="bar"><span style=${`width:${Math.min(100, (count / reference) * 100)}%`}></span></div>`}
      <div class="pomo-foot">
        <span>${count > 0
          ? `${formatDuration(count * config.pomodoro.minutes)} de foco`
          : disabled ? '' : empty ? 'Toque no número para digitar' : 'Nenhum Pomodoro'}</span>
      </div>
      <${QualitySection} key=${day.date} day=${day} onChange=${onChange} disabled=${disabled} isToday=${isToday} />
    </div>
  `;
}

// ---------- Tela ----------

function eyebrowFor(date, today) {
  const weekday = WEEKDAY_NAMES[isoWeekday(date) - 1];
  if (date === today) return `Hoje · ${weekday}`;
  if (date === addDays(today, -1)) return `Ontem · ${weekday}`;
  return weekday;
}

export function TodayScreen({ ctx }) {
  const { now, mode, data } = ctx;
  const today = now.date;
  const [picked, setPicked] = useState(null); // null = acompanhar o dia de hoje
  const [sheet, setSheet] = useState(null); // 'calendar' | 'absence'

  const selected = picked && canRecord(picked, today) ? picked : today;
  const recordable = canRecord(selected, today);
  const start = firstDayOfYear(FIRST_YEAR);
  const daysToStart = diffDays(today, start);
  const beforeStart = daysToStart > 0;

  const day = data.days.get(selected) ?? emptyDay(selected);
  const config = configFor(data.configs, selected);
  // Cada alteração parte da versão mais recente do dia.
  const save = (change) => recordable && data.updateDay(selected, change);
  const select = (date) => setPicked(date === today ? null : date);
  const absenceName = ABSENCE_TYPES.find((a) => a.id === day.absence)?.name;

  // Toque num item bloqueado: mensagem curta que some sozinha, para não parecer defeito.
  const [lockedHint, setLockedHint] = useState(false);
  const hintTimer = useRef(null);
  useEffect(() => () => clearTimeout(hintTimer.current), []);
  const showLockedHint = () => {
    setLockedHint(true);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setLockedHint(false), 2500);
  };
  const lockedText = beforeStart ? 'O registro começa em 1º de janeiro' : 'Este dia não pode ser registrado';

  const [first, second, ...rest] = DAILY_HABITS;
  const habitRow = (h) => html`
    <${HabitRow} key=${h.id} habit=${h} name=${ctx.name(h.id)} done=${isHabitDone(day, h.id)} disabled=${!recordable}
      onToggle=${() => save((d) => toggleHabit(d, h.id))} />`;

  return html`
    <main class="screen">
      <${TopBar}
        eyebrow=${eyebrowFor(selected, today)}
        title=${formatDayMonth(selected)}
        titleLabel=${`${formatDayMonth(selected)}. Abrir calendário`}
        onTitleClick=${recordable ? () => setSheet('calendar') : null}
        ctx=${ctx}
      >
        ${recordable && html`
          <button class="icon-btn" aria-label="Ausência neste dia" onClick=${() => setSheet('absence')}><${IconMore} /></button>`}
      </${TopBar}>

      ${beforeStart && mode === 'real' && html`
        <div class="card countdown">
          <span class="countdown-num num">${daysToStart}</span>
          <span class="countdown-text">
            ${daysToStart === 1 ? 'dia' : 'dias'} para começar<br />${formatFull(start)}
          </span>
        </div>`}

      ${recordable && html`<${WeekStrip} selected=${selected} today=${today} days=${data.days} onSelect=${select} />`}

      ${absenceName && html`
        <button class="absence-chip" onClick=${() => setSheet('absence')}>${absenceName}</button>`}

      <div class="locked-wrap">
        <div class="card list ${recordable ? '' : 'is-disabled'}">
          ${habitRow(first)}
          ${habitRow(second)}
          <${PomodoroCard} day=${day} config=${config} name=${ctx.name('trabalho')} onChange=${save} disabled=${!recordable} isToday=${selected === today} />
          ${rest.map(habitRow)}
        </div>
        ${!recordable && html`
          <button class="locked-overlay" aria-label=${lockedText} onClick=${showLockedHint}></button>`}
      </div>

      ${lockedHint && html`<div class="toast" role="status">${lockedText}</div>`}

      ${recordable && (!isDayRegistered(day) || day.reviewed) && html`
        <button class="quiet-btn ${day.reviewed ? 'is-on' : ''}" aria-pressed=${day.reviewed}
          onClick=${() => save(toggleReviewed)}>
          ${day.reviewed ? 'Dia revisado ✓' : 'Dia revisado'}
        </button>`}

      ${mode === 'real' && html`<${BackupReminder} ctx=${ctx} />`}

      ${!recordable && beforeStart && html`
        <p class="preview-note">
          O registro começa em 1º de janeiro. Para experimentar agora, ligue o modo de demonstração nas configurações.
        </p>`}

      ${sheet === 'calendar' && html`
        <${CalendarSheet} selected=${selected} today=${today} days=${data.days} onSelect=${select} onClose=${() => setSheet(null)} />`}
      ${sheet === 'absence' && html`
        <${AbsenceSheet} date=${selected} today=${today} days=${data.days} saveDays=${data.saveDays} onClose=${() => setSheet(null)} />`}
    </main>
  `;
}
