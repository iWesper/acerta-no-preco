import type { GameConfig, PrizeModel } from './config';
import { parseBid, type BidRule, type WheelRule } from './game';
import { LANGUAGES, stringsFor, type Language } from './i18n/languages';
import type { Strings } from './i18n/pt-PT';
import { PRESET_IDS, PRESETS, resolveRules, type Preset } from './rules';
import { clearSetup, CONTESTANTS, MAX_PRIZES, readSetupFile, setupFile, SETTINGS, storeSetup } from './settings';

/**
 * The setup screen: a guided first visit (event → rules → prizes → done), and
 * the same options on one page behind Preparar. Nothing here touches the game
 * while it is open; saving stores the setup and reloads, so the show starts
 * from the new settings.
 */

const WELCOMED_KEY = 'acerta-no-preco:welcomed';
const FEEDBACK = 'mailto:hello@luiscosta.dev?subject=Acerta%20no%20Pre%C3%A7o!';
const MODELS: PrizeModel[] = ['gift', 'basket', 'envelope', 'wine', 'balloon', 'stand', 'platter'];
const WHEEL_RULES: WheelRule[] = ['runnerUp', 'losers', 'everyone'];
const STEPS = ['event', 'rules', 'prizes', 'done'] as const;
type Step = (typeof STEPS)[number];
type Mode = 'guide' | 'edit';

interface DraftPrize {
  name: string;
  /** As typed, so a half-written price isn't lost. */
  price: string;
  model: PrizeModel;
  photo?: string;
}

interface Draft {
  language: Language;
  edition: string;
  occasion: string;
  farewell: string;
  showCredit: boolean;
  preset: Preset;
  bidRule?: BidRule;
  wheel?: boolean;
  final?: boolean;
  contestantsPerRound: number;
  wheelEntrants: WheelRule;
  prizes: DraftPrize[];
  /** Fields still showing the language's example: they follow the language and aren't saved. */
  example: { edition: boolean; occasion: boolean; farewell: boolean; prizes: boolean };
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** A price for editing, written the way the language writes it. */
const priceText = (euros: number, language: Language) => euros.toFixed(2).replace('.', language === 'en' ? '.' : ',');

function draftFrom(settings: typeof SETTINGS): Draft {
  const demo = stringsFor(settings.language).demo;
  return {
    language: settings.language,
    edition: settings.edition,
    occasion: settings.occasion,
    farewell: settings.farewell,
    showCredit: settings.showCredit,
    preset: settings.preset ?? 'classico',
    bidRule: settings.bidRule,
    wheel: settings.wheel,
    final: settings.final,
    contestantsPerRound: settings.contestantsPerRound,
    wheelEntrants: settings.wheelEntrants,
    prizes: settings.prizes.map((p) => ({ ...p, price: priceText(p.price, settings.language) })),
    example: {
      edition: settings.edition === demo.edition,
      occasion: settings.occasion === demo.occasion,
      farewell: settings.farewell === demo.farewell,
      prizes: sameJson(settings.prizes, demo.prizes),
    },
  };
}

/** Fills in whatever is still the example with the example in the draft's language. */
function followLanguage(d: Draft): void {
  const demo = stringsFor(d.language).demo;
  if (d.example.edition) d.edition = demo.edition;
  if (d.example.occasion) d.occasion = demo.occasion;
  if (d.example.farewell) d.farewell = demo.farewell;
  if (d.example.prizes) d.prizes = demo.prizes.map((p) => ({ ...p, price: priceText(p.price, d.language) }));
}

const rulesOf = (d: Draft) => resolveRules(d, d.prizes.length);
const chosen = (d: Draft) => ({ ...PRESETS[d.preset], ...defined({ bidRule: d.bidRule, wheel: d.wheel, final: d.final }) });
function defined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** The settings to store: everything chosen, minus what is still the example. */
function settingsOf(d: Draft): Partial<GameConfig> {
  const out: Partial<GameConfig> = {
    language: d.language,
    showCredit: d.showCredit,
    preset: d.preset,
    contestantsPerRound: d.contestantsPerRound,
    wheelEntrants: d.wheelEntrants,
    ...defined({ bidRule: d.bidRule, wheel: d.wheel, final: d.final }),
  };
  if (!d.example.edition) out.edition = d.edition.trim();
  if (!d.example.occasion) out.occasion = d.occasion.trim();
  if (!d.example.farewell) out.farewell = d.farewell.trim();
  if (!d.example.prizes) {
    out.prizes = d.prizes.map((p) => ({
      name: p.name.trim(),
      price: (parseBid(p.price) ?? 0) / 100,
      model: p.model,
      ...(p.photo ? { photo: p.photo } : {}),
    }));
  }
  return out;
}

/** Field id → message, for every prize that can't be saved as it is. */
function prizeErrors(d: Draft, t: Strings['setup']): Map<string, string> {
  const errors = new Map<string, string>();
  d.prizes.forEach((p, i) => {
    if (!p.name.trim()) errors.set(`s-p${i}-name`, t.prizes.nameError);
    if (parseBid(p.price) === null) errors.set(`s-p${i}-price`, t.prizes.priceError);
  });
  return errors;
}

/** A photo from the computer or phone, reduced to 1024 px so a whole show fits in the browser. */
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const wasWelcomed = (): boolean => {
  try {
    return localStorage.getItem(WELCOMED_KEY) === '1';
  } catch {
    return true;
  }
};

function markWelcomed(): void {
  try {
    localStorage.setItem(WELCOMED_KEY, '1');
  } catch {
    // Without storage the guide simply shows again next time.
  }
}

export class Setup {
  private dialog = document.createElement('dialog');
  private draft = draftFrom(SETTINGS);
  private mode: Mode = 'edit';
  private step = 0;
  private hasGame = false;
  private showErrors = false;
  private advancedOpen = false;
  private status = '';
  private resetArmed = false;
  private resetTimer = 0;
  private photoFor = -1;
  private photoInput = document.createElement('input');
  private fileInput = document.createElement('input');

  constructor(
    private onClose: () => void,
    private onOpen: () => void = () => undefined,
  ) {
    this.dialog.className = 'setup';
    this.dialog.setAttribute('aria-labelledby', 's-title');
    document.body.append(this.dialog);
    for (const [input, accept] of [[this.photoInput, 'image/*'], [this.fileInput, '.json,application/json']] as const) {
      input.type = 'file';
      input.accept = accept;
      input.hidden = true;
      document.body.append(input);
    }
    this.photoInput.addEventListener('change', () => void this.takePhoto());
    this.fileInput.addEventListener('change', () => void this.openFile());
    // Every action is a button; Enter in a field never submits the form.
    this.dialog.addEventListener('submit', (e) => e.preventDefault());
    this.dialog.addEventListener('input', (e) => this.onInput(e.target as HTMLElement, false));
    this.dialog.addEventListener('change', (e) => this.onInput(e.target as HTMLElement, true));
    this.dialog.addEventListener('click', (e) => {
      const el = (e.target as Element).closest<HTMLElement>('[data-do]');
      if (el) this.onAction(el.dataset.do!, Number(el.dataset.i ?? -1));
    });
    this.dialog.addEventListener('toggle', (e) => {
      if ((e.target as HTMLElement).id === 's-adv') this.advancedOpen = (e.target as HTMLDetailsElement).open;
    }, true);
    // Escape in the guide means "not now": play the example.
    this.dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      if (this.mode === 'guide') this.playNow();
      else this.close();
    });
    // However the setup closes. Before any click or key press, the browser can close it
    // on Escape without a cancel event, so the clean-up can't live in the handler above.
    this.dialog.addEventListener('close', () => {
      // Closing the guide, by any route, means it has been seen.
      if (this.mode === 'guide') markWelcomed();
      document.documentElement.classList.remove('setup-open');
      this.onClose();
    });
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  open(mode: Mode, hasGame = false): void {
    this.mode = mode;
    this.hasGame = hasGame;
    this.draft = draftFrom(SETTINGS);
    this.step = 0;
    this.showErrors = false;
    this.status = '';
    this.advancedOpen = false;
    this.render();
    // The stage behind stands still while the setup covers it (see .setup-open in style.css).
    document.documentElement.classList.add('setup-open');
    this.onOpen();
    this.dialog.showModal();
    this.dialog.querySelector<HTMLElement>(mode === 'guide' ? '#s-step-title' : '#s-title')?.focus();
  }

  /** Closes the setup; the dialog's close event does the rest. */
  private close(): void {
    this.dialog.close();
  }

  private get t(): Strings['setup'] {
    return stringsFor(this.draft.language).setup;
  }

  // -------------------------------------------------------------- input

  private onInput(el: HTMLElement, committed: boolean): void {
    const d = this.draft;
    const value = (el as HTMLInputElement).value;
    const checked = (el as HTMLInputElement).checked;
    const prize = el.id.match(/^s-p(\d+)-(name|price|model)$/);
    if (prize) {
      const p = d.prizes[Number(prize[1])];
      d.example.prizes = false;
      if (prize[2] === 'model') p.model = value as PrizeModel;
      else p[prize[2] as 'name' | 'price'] = value;
      // Fixing a field clears its message straight away.
      if (this.showErrors && !committed) this.refreshErrors();
      return;
    }
    switch (el.id) {
      case 's-edition':
      case 's-occasion':
      case 's-farewell': {
        const key = el.id.slice(2) as 'edition' | 'occasion' | 'farewell';
        d[key] = value;
        d.example[key] = false;
        return;
      }
      case 's-credit':
        d.showCredit = checked;
        return;
      case 's-lang':
        d.language = value as Language;
        followLanguage(d);
        return this.render('s-lang');
      case 's-perround':
        d.contestantsPerRound = Number(value);
        return;
      case 's-final':
        d.final = checked;
        return this.render('s-final');
      case 's-wheel':
        d.wheel = checked;
        return this.render('s-wheel');
      case 's-entrants':
        d.wheelEntrants = value as WheelRule;
        return;
    }
    if ((el as HTMLInputElement).name === 'preset' && committed) {
      d.preset = value as Preset;
      // A new preset brings its own rules.
      d.bidRule = d.wheel = d.final = undefined;
      return this.render(el.id);
    }
    if ((el as HTMLInputElement).name === 'bidRule' && committed) {
      d.bidRule = value as BidRule;
      return this.render(el.id);
    }
  }

  private onAction(action: string, i: number): void {
    const d = this.draft;
    switch (action) {
      case 'next':
        if (STEPS[this.step] === 'prizes' && !this.prizesValid()) return;
        this.step++;
        return this.render(undefined, true);
      case 'back':
        this.step--;
        return this.render(undefined, true);
      case 'save':
        return this.save();
      case 'cancel':
        return this.close();
      case 'play-now':
        return this.playNow();
      case 'export':
        return this.exportFile();
      case 'import':
        this.fileInput.value = '';
        return this.fileInput.click();
      case 'reset':
        return this.reset();
      case 'add':
        if (d.prizes.length >= MAX_PRIZES) return;
        d.example.prizes = false;
        d.prizes.push({ name: '', price: '', model: 'gift' });
        return this.render(`s-p${d.prizes.length - 1}-name`);
      case 'up':
      case 'down': {
        const j = action === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= d.prizes.length) return;
        d.example.prizes = false;
        [d.prizes[i], d.prizes[j]] = [d.prizes[j], d.prizes[i]];
        // Stay on the same button of the moved prize, or the other one at the end of the list.
        const keep = (action === 'up' && j === 0) || (action === 'down' && j === d.prizes.length - 1);
        return this.render(`s-p${j}-${keep ? (action === 'up' ? 'down' : 'up') : action}`);
      }
      case 'remove':
        if (d.prizes.length <= 1) return;
        d.example.prizes = false;
        d.prizes.splice(i, 1);
        return this.render(d.prizes.length ? `s-p${Math.min(i, d.prizes.length - 1)}-name` : 's-add');
      case 'photo':
        this.photoFor = i;
        this.photoInput.value = '';
        return this.photoInput.click();
      case 'unphoto':
        d.example.prizes = false;
        delete d.prizes[i].photo;
        return this.render(`s-p${i}-photo`);
    }
  }

  private async takePhoto(): Promise<void> {
    const file = this.photoInput.files?.[0];
    const i = this.photoFor;
    if (!file || !this.draft.prizes[i]) return;
    try {
      this.draft.prizes[i].photo = await shrinkPhoto(file);
      this.draft.example.prizes = false;
      this.status = '';
    } catch {
      this.status = this.t.prizes.photoError;
    }
    this.render(`s-p${i}-photo`);
  }

  private async openFile(): Promise<void> {
    const file = this.fileInput.files?.[0];
    if (!file) return;
    const read = readSetupFile(await file.text());
    if ('error' in read) {
      this.status = this.t.file[read.error];
      return this.render();
    }
    const opened = { ...SETTINGS, ...read.settings, language: read.settings.language ?? this.draft.language };
    this.draft = draftFrom({ ...opened, ...this.exampleFill(opened.language, read.settings) });
    this.status = this.t.file.opened;
    this.showErrors = false;
    // In the guide, a file brings everything: go straight to the summary.
    if (this.mode === 'guide') this.step = STEPS.indexOf('done');
    this.render(undefined, this.mode === 'guide');
  }

  /** What a setup file leaves out falls back to the example in its language. */
  private exampleFill(language: Language, from: Partial<GameConfig>) {
    const demo = stringsFor(language).demo;
    return {
      edition: from.edition ?? demo.edition,
      occasion: from.occasion ?? demo.occasion,
      farewell: from.farewell ?? demo.farewell,
      prizes: from.prizes ?? demo.prizes,
    };
  }

  private prizesValid(): boolean {
    const errors = prizeErrors(this.draft, this.t);
    if (!errors.size) return true;
    this.showErrors = true;
    if (this.mode === 'guide') this.step = STEPS.indexOf('prizes');
    this.render([...errors.keys()][0]);
    return false;
  }

  /** Shows or clears field messages without rebuilding the form, so typing isn't interrupted. */
  private refreshErrors(): void {
    const errors = prizeErrors(this.draft, this.t);
    this.dialog.querySelectorAll<HTMLInputElement>('[data-field]').forEach((input) => {
      const message = errors.get(input.id);
      const note = this.dialog.querySelector(`#${input.id}-err`);
      input.toggleAttribute('aria-invalid', Boolean(message));
      if (note) note.textContent = message ?? '';
    });
  }

  private save(): void {
    if (!this.prizesValid()) return;
    if (!storeSetup(settingsOf(this.draft))) {
      this.status = this.t.storageFull;
      return this.render();
    }
    markWelcomed();
    // The game reads its settings when it starts.
    location.reload();
  }

  private playNow(): void {
    this.close();
  }

  private exportFile(): void {
    if (!this.prizesValid()) return;
    const blob = new Blob([setupFile(settingsOf(this.draft))], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'acerta-no-preco.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /** Two clicks, like a new game, so a slip can't wipe a prepared show. */
  private reset(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.resetTimer = window.setTimeout(() => {
        this.resetArmed = false;
        if (this.isOpen) this.render();
      }, 3500);
      return this.render('s-reset');
    }
    clearTimeout(this.resetTimer);
    clearSetup();
    location.reload();
  }

  // ------------------------------------------------------------- render

  /** Rebuilds the form, then puts the focus back where it was (or on `focus`). */
  private render(focus?: string, stepChanged = false): void {
    const keep = focus ?? (document.activeElement as HTMLElement | null)?.id;
    const scroll = this.dialog.querySelector('.s-body')?.scrollTop ?? 0;
    this.dialog.lang = this.draft.language;
    this.dialog.innerHTML = this.view();
    const body = this.dialog.querySelector('.s-body');
    if (body && !stepChanged) body.scrollTop = scroll;
    if (this.showErrors) this.refreshErrors();
    const target = stepChanged ? this.dialog.querySelector<HTMLElement>('#s-step-title') : keep ? this.dialog.querySelector<HTMLElement>(`#${keep}`) : null;
    target?.focus({ preventScroll: true });
    // Keep the field and its label clear of the header and the buttons.
    target?.closest('.s-field, .s-check, .s-card, .s-section')?.scrollIntoView({ block: target.id === 's-step-title' ? 'start' : 'nearest' });
  }

  private view(): string {
    const t = this.t;
    const guide = this.mode === 'guide';
    const step = STEPS[this.step];
    const sections = guide ? [this.section(step)] : (['event', 'rules', 'prizes'] as Step[]).map((s) => this.section(s));
    const intro = guide ? t.welcome : t.editIntro;
    const stepper = guide
      ? `<ol class="s-steps" aria-label="${esc(t.steps)}">${STEPS.map(
          (s, i) => `<li${i === this.step ? ' aria-current="step"' : ''} class="${i < this.step ? 'done' : ''}">${esc(this.stepTitle(s))}</li>`,
        ).join('')}</ol>`
      : '';
    return `
      <form novalidate>
        <div class="s-head">
          <h2 id="s-title" tabindex="-1">${esc(t.title)}</h2>
          <p>${esc(intro)}</p>
          ${stepper}
        </div>
        <div class="s-body">
          ${this.hasGame && !guide ? `<p class="s-note">${esc(t.gameInProgress)}</p>` : ''}
          ${sections.join('')}
          ${guide ? '' : this.fileSection()}
          <p class="s-status" role="status">${esc(this.status)}</p>
        </div>
        <div class="s-foot">${guide ? this.guideButtons() : this.editButtons()}</div>
      </form>`;
  }

  private stepTitle(step: Step): string {
    const t = this.t;
    return step === 'event' ? t.event.title : step === 'rules' ? t.rules.title : step === 'prizes' ? t.prizes.title : t.done.title;
  }

  private section(step: Step): string {
    const guide = this.mode === 'guide';
    const heading = guide
      ? `<p class="s-eyebrow">${esc(this.t.stepOf(this.step + 1, STEPS.length))}</p><h3 id="s-step-title" tabindex="-1">${esc(this.stepTitle(step))}</h3>`
      : `<h3>${esc(this.stepTitle(step))}</h3>`;
    const body =
      step === 'event' ? this.eventFields() : step === 'rules' ? this.rulesFields() : step === 'prizes' ? this.prizeFields() : this.summary();
    return `<section class="s-section s-${step}">${heading}${body}</section>`;
  }

  private field(id: string, label: string, value: string, hint = '', attrs = ''): string {
    return `<div class="s-field">
      <label for="${id}">${esc(label)}</label>
      <input id="${id}" value="${esc(value)}" ${hint ? `aria-describedby="${id}-hint"` : ''} ${attrs} />
      ${hint ? `<p class="s-hint" id="${id}-hint">${esc(hint)}</p>` : ''}
    </div>`;
  }

  private eventFields(): string {
    const { t, draft: d } = this;
    const languages = LANGUAGES.map(
      (l) => `<option value="${l.code}"${l.code === d.language ? ' selected' : ''}>${esc(l.name)}${l.beta ? ` (${t.beta})` : ''}</option>`,
    ).join('');
    const guide = this.mode === 'guide';
    return `
      <div class="s-field">
        <label for="s-lang">${esc(t.language)}</label>
        <select id="s-lang">${languages}</select>
      </div>
      ${this.field('s-edition', t.event.edition, d.edition, t.event.editionHint, 'maxlength="80" autocomplete="off"')}
      ${this.field('s-occasion', t.event.occasion, d.occasion, t.event.occasionHint, 'maxlength="80" autocomplete="off"')}
      ${this.field('s-farewell', t.event.farewell, d.farewell, t.event.farewellHint, 'maxlength="80" autocomplete="off"')}
      <label class="s-check"><input type="checkbox" id="s-credit"${d.showCredit ? ' checked' : ''} /> ${esc(t.event.credit)}</label>
      ${
        guide
          ? `<div class="s-aside">
              <p>${esc(t.file.importHint)}</p>
              <button type="button" class="s-btn ghost" data-do="import">${esc(t.file.import)}</button>
            </div>`
          : ''
      }`;
  }

  private rulesFields(): string {
    const { t, draft: d } = this;
    const presets = PRESET_IDS.map((id) => {
      const [name, hint] = t.rules.presets[id];
      return `<label class="s-card">
        <input type="radio" name="preset" id="s-preset-${id}" value="${id}"${d.preset === id ? ' checked' : ''} aria-describedby="s-preset-${id}-hint" />
        <span><b>${esc(name)}</b><small id="s-preset-${id}-hint">${esc(hint)}</small></span>
      </label>`;
    }).join('');
    const rules = chosen(d);
    const resolved = rulesOf(d);
    const perRound = Array.from({ length: CONTESTANTS.max - CONTESTANTS.min + 1 }, (_, i) => CONTESTANTS.min + i)
      .map((n) => `<option${n === d.contestantsPerRound ? ' selected' : ''}>${n}</option>`)
      .join('');
    const bidRules = (['under', 'closest'] as BidRule[])
      .map(
        (r) => `<label class="s-check"><input type="radio" name="bidRule" id="s-bid-${r}" value="${r}"${rules.bidRule === r ? ' checked' : ''} /> ${esc(t.rules[r])}</label>`,
      )
      .join('');
    const entrants = WHEEL_RULES.map(
      (r) => `<option value="${r}"${d.wheelEntrants === r ? ' selected' : ''}>${esc(t.rules.entrants[r])}</option>`,
    ).join('');
    const finalNote = rules.final && !resolved.final ? `<p class="s-note">${esc(t.rules.finalNeeds(rules.wheel ? 2 : 3))}</p>` : '';
    return `
      <fieldset class="s-cards">
        <legend>${esc(t.rules.legend)}</legend>
        ${presets}
      </fieldset>
      ${finalNote}
      <details id="s-adv"${this.advancedOpen ? ' open' : ''}>
        <summary>${esc(t.rules.advanced)}</summary>
        <div class="s-field">
          <label for="s-perround">${esc(t.rules.perRound)}</label>
          <select id="s-perround">${perRound}</select>
        </div>
        <fieldset class="s-group">
          <legend>${esc(t.rules.bidRule)}</legend>
          ${bidRules}
        </fieldset>
        <label class="s-check"><input type="checkbox" id="s-final"${rules.final ? ' checked' : ''} /> ${esc(t.rules.final)}</label>
        <label class="s-check"><input type="checkbox" id="s-wheel"${rules.wheel && rules.final ? ' checked' : ''}${rules.final ? '' : ' disabled'} /> ${esc(t.rules.wheel)}</label>
        <div class="s-field">
          <label for="s-entrants">${esc(t.rules.wheelEntrants)}</label>
          <select id="s-entrants"${rules.wheel && rules.final ? '' : ' disabled'}>${entrants}</select>
        </div>
      </details>`;
  }

  private prizeFields(): string {
    const { t, draft: d } = this;
    const final = rulesOf(d).final;
    const last = d.prizes.length - 1;
    const rows = d.prizes.map((p, i) => {
      const id = `s-p${i}`;
      const label = `${t.prizes.number(i + 1)}${final && i === last ? ` · ${t.prizes.finalLabel}` : ''}`;
      const who = p.name.trim() || t.prizes.number(i + 1);
      const models = MODELS.map((m) => `<option value="${m}"${p.model === m ? ' selected' : ''}>${esc(t.prizes.models[m])}</option>`).join('');
      return `<li>
        <fieldset class="s-prize">
          <legend>${esc(label)}</legend>
          <div class="s-row">
            <div class="s-field s-grow">
              <label for="${id}-name">${esc(t.prizes.name)}</label>
              <input id="${id}-name" data-field value="${esc(p.name)}" maxlength="60" autocomplete="off" aria-describedby="${id}-name-err" />
              <p class="s-error" id="${id}-name-err"></p>
            </div>
            <div class="s-field s-price">
              <label for="${id}-price">${esc(t.prizes.price)}</label>
              <input id="${id}-price" data-field value="${esc(p.price)}" inputmode="decimal" autocomplete="off" aria-describedby="${id}-price-err" />
              <p class="s-error" id="${id}-price-err"></p>
            </div>
          </div>
          <div class="s-row">
            <div class="s-field s-grow">
              <label for="${id}-model">${esc(t.prizes.model)}</label>
              <select id="${id}-model">${models}</select>
            </div>
            <div class="s-photo">
              ${p.photo ? `<img src="${p.photo}" alt="" />` : ''}
              <button type="button" class="s-btn ghost small" id="${id}-photo" data-do="photo" data-i="${i}" aria-describedby="s-photo-hint">${esc(p.photo ? t.prizes.changePhoto : t.prizes.addPhoto)}</button>
              ${p.photo ? `<button type="button" class="s-btn link small" id="${id}-unphoto" data-do="unphoto" data-i="${i}" aria-label="${esc(`${t.prizes.removePhoto}: ${who}`)}">${esc(t.prizes.removePhoto)}</button>` : ''}
            </div>
          </div>
          <div class="s-order">
            <button type="button" class="s-btn link small" id="${id}-up" data-do="up" data-i="${i}"${i === 0 ? ' disabled' : ''} aria-label="${esc(`${t.prizes.moveUp}: ${who}`)}">↑ ${esc(t.prizes.moveUp)}</button>
            <button type="button" class="s-btn link small" id="${id}-down" data-do="down" data-i="${i}"${i === last ? ' disabled' : ''} aria-label="${esc(`${t.prizes.moveDown}: ${who}`)}">↓ ${esc(t.prizes.moveDown)}</button>
            <button type="button" class="s-btn link small" id="${id}-remove" data-do="remove" data-i="${i}"${d.prizes.length <= 1 ? ' disabled' : ''} aria-label="${esc(`${t.prizes.remove}: ${who}`)}">${esc(t.prizes.remove)}</button>
          </div>
        </fieldset>
      </li>`;
    }).join('');
    const full = d.prizes.length >= MAX_PRIZES;
    return `
      <p class="s-secret">${esc(t.prizes.secret)}</p>
      <p>${esc(t.prizes.intro)}${final ? ` ${esc(t.prizes.finalNote)}` : ''}</p>
      <p class="s-hint" id="s-photo-hint">${esc(t.prizes.photoHint)}</p>
      <ol class="s-prizes">${rows}</ol>
      <button type="button" class="s-btn ghost" id="s-add" data-do="add"${full ? ' disabled aria-describedby="s-max"' : ''}>+ ${esc(t.prizes.add)}</button>
      ${full ? `<p class="s-hint" id="s-max">${esc(t.prizes.max(MAX_PRIZES))}</p>` : ''}`;
  }

  private summary(): string {
    const { t, draft: d } = this;
    const language = LANGUAGES.find((l) => l.code === d.language)!.name;
    const event = [d.edition, d.occasion].filter((s) => s.trim()).join(' · ') || '—';
    return `
      <p>${esc(t.done.intro)}</p>
      <dl class="s-summary">
        <dt>${esc(t.done.summaryEvent)}</dt><dd>${esc(event)}</dd>
        <dt>${esc(t.done.summaryRules)}</dt><dd>${esc(t.rules.presets[d.preset][0])}</dd>
        <dt>${esc(t.done.summaryPrizes)}</dt><dd>${esc(t.done.prizeCount(d.prizes.length))}</dd>
        <dt>${esc(t.done.summaryLanguage)}</dt><dd>${esc(language)}</dd>
      </dl>
      <div class="s-aside">
        <p>${esc(t.file.exportHint)}</p>
        <button type="button" class="s-btn ghost" data-do="export">${esc(t.file.export)}</button>
      </div>`;
  }

  private fileSection(): string {
    const t = this.t;
    return `<section class="s-section s-file">
      <h3>${esc(t.file.title)}</h3>
      <div class="s-aside">
        <p>${esc(t.file.exportHint)}</p>
        <button type="button" class="s-btn ghost" data-do="export">${esc(t.file.export)}</button>
      </div>
      <div class="s-aside">
        <p>${esc(t.file.importHint)}</p>
        <button type="button" class="s-btn ghost" data-do="import">${esc(t.file.import)}</button>
      </div>
      <p><a href="${FEEDBACK}">${esc(t.help)}</a></p>
    </section>`;
  }

  private guideButtons(): string {
    const t = this.t;
    const step = STEPS[this.step];
    const left =
      this.step === 0
        ? `<button type="button" class="s-btn link" data-do="play-now" aria-describedby="s-play-hint">${esc(t.playNow)}</button>
           <span class="s-hint" id="s-play-hint">${esc(t.playNowHint)}</span>`
        : `<button type="button" class="s-btn ghost" data-do="back">${esc(t.back)}</button>`;
    const right =
      step === 'done'
        ? `<button type="button" class="s-btn" data-do="save">${esc(t.done.start)}</button>`
        : `<button type="button" class="s-btn" data-do="next">${esc(t.next)}</button>`;
    return `<div class="s-left">${left}</div><a class="s-help" href="${FEEDBACK}">${esc(t.help)}</a>${right}`;
  }

  private editButtons(): string {
    const t = this.t;
    return `<div class="s-left">
        <button type="button" class="s-btn link" id="s-reset" data-do="reset">${esc(this.resetArmed ? t.resetConfirm : t.reset)}</button>
      </div>
      <button type="button" class="s-btn ghost" data-do="cancel">${esc(t.cancel)}</button>
      <button type="button" class="s-btn" data-do="save">${esc(t.save)}</button>`;
  }
}
