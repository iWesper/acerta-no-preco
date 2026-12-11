import { CONFIG, type GameConfig, type Prize, type PrizeModel } from './config';
import { parseBid, type BidRule, type WheelRule } from './game';
import { LANGUAGES, stringsFor, type Language } from './i18n/languages';
import type { Strings } from './i18n/pt-PT';
import { PRESET_IDS, PRESETS, resolveRules, type Preset } from './rules';
import {
  clearSetup,
  CONTESTANTS,
  loadSettings,
  MAX_PRIZES,
  parseSettings,
  readDraft,
  readSetupFile,
  setupFile,
  SETTINGS,
  storeDraft,
  storeSetup,
  type Settings,
} from './settings';
import { modelThumbs } from './thumbs';

/**
 * Personalizar: a panel beside the stage, and the stage is its preview. Every
 * change is kept as it is made (no Save button) and the show plays with it
 * straight away. A prize still missing its name or price is kept as a draft
 * until it is complete, so the game never plays half a prize. Deleting,
 * resetting or opening a file happens at once and can be undone for a few
 * seconds.
 */

const WELCOMED_KEY = 'acerta-no-preco:welcomed';
const FEEDBACK = 'hello@luiscosta.dev';
const GUIDE = 'https://github.com/iWesper/acerta-no-preco';
const MODELS: PrizeModel[] = ['gift', 'basket', 'envelope', 'wine', 'balloon', 'stand', 'platter'];
const WHEEL_RULES: WheelRule[] = ['runnerUp', 'losers', 'everyone'];
/** How long Desfazer stays on screen. */
const UNDO_MS = 8000;
/** How long the stage shows full size for Testar som e imagem. */
const TEST_MS = 4000;
/** Typing is shown at once; storing it (photos included) waits for a pause. */
const STORE_DELAY = 400;

type Pane = 'home' | 'event' | 'rules' | 'prizes' | 'prize' | 'file';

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

/** What the stage shows while Personalizar is open. */
export type Preview =
  | { kind: 'title'; line?: 'edition' | 'occasion' }
  | { kind: 'farewell' }
  | { kind: 'order' }
  | { kind: 'prize'; prize: Pick<Prize, 'model' | 'photo'>; name: string; label: string };

export interface PanelHooks {
  /** The settings changed: play with these from now on. */
  apply(settings: Settings): void;
  /** Show this on the stage. */
  preview(preview: Preview): void;
  /** The panel closed. */
  closed(): void;
  /** Play a sound and a burst of confetti, for Testar som e imagem. */
  test(): void;
  /** A game in progress: none, one that will carry on, or one these changes have ended. */
  game(): 'none' | 'kept' | 'lost';
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** A price for editing, written the way the language writes it. */
const priceText = (euros: number, language: Language) => euros.toFixed(2).replace('.', language === 'en' ? '.' : ',');
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function draftFrom(settings: Settings): Draft {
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

/** A draft kept from an earlier visit, if it still looks like one. */
function storedDraft(): Draft | null {
  const d = readDraft() as Partial<Draft> | null;
  const ok =
    d &&
    typeof d === 'object' &&
    LANGUAGES.some((l) => l.code === d.language) &&
    PRESET_IDS.includes(d.preset as Preset) &&
    Array.isArray(d.prizes) &&
    d.prizes.length > 0 &&
    d.prizes.length <= MAX_PRIZES &&
    d.prizes.every((p) => p && typeof p.name === 'string' && typeof p.price === 'string' && MODELS.includes(p.model)) &&
    typeof d.example === 'object';
  return ok ? (d as Draft) : null;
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

/** What is missing from a prize: its name, its price, both or neither. */
const missing = (p: DraftPrize) => ({ name: !p.name.trim(), price: parseBid(p.price) === null });
const isIncomplete = (p: DraftPrize) => {
  const m = missing(p);
  return m.name || m.price;
};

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

/** Whether Personalizar has been opened in this browser; until then the title screen says it exists. */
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
    // Without storage the hint simply shows again next time.
  }
}

const ICONS = {
  event: '<path d="M4 4h12v13H4zM4 8h12M8 2v4M12 2v4" />',
  rules: '<path d="M6 5h11M6 10h11M6 15h11M2.5 5h.5M2.5 10h.5M2.5 15h.5" />',
  prizes: '<path d="M3 8h14v3H3zM4.5 11h11v6h-11zM10 8v9M10 8C8 4 5 5 6.5 7.5M10 8c2-4 5-3 3.5-.5" />',
  file: '<path d="M5 2h7l4 4v12H5zM12 2v4h4M8 11h6M8 14h6" />',
  test: '<path d="M3 8v4h3l4 3V5L6 8zM13 7.5a3.5 3.5 0 0 1 0 5M15 5a7 7 0 0 1 0 10" />',
  back: '<path d="M12 4 6 10l6 6" />',
  next: '<path d="m8 4 6 6-6 6" />',
  up: '<path d="m5 12 5-5 5 5" />',
  down: '<path d="m5 8 5 5 5-5" />',
  grip: '<path d="M7 5h.01M7 10h.01M7 15h.01M13 5h.01M13 10h.01M13 15h.01" />',
  plus: '<path d="M10 4v12M4 10h12" />',
  eye: '<path d="M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6z" /><circle cx="10" cy="10" r="2.5" />',
};
const icon = (name: keyof typeof ICONS) =>
  `<svg class="p-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

export class Setup {
  private panel = document.createElement('section');
  private main = document.createElement('div');
  private toastEl = document.createElement('div');
  private peekBack = document.createElement('button');
  private draft: Draft = storedDraft() ?? draftFrom(SETTINGS);
  private pane: Pane = 'home';
  private prizeIdx = 0;
  private scrollWatch?: ResizeObserver;
  /** Fields the organizer has left, so their messages can show. */
  private touched = new Set<string>();
  private showAllErrors = false;
  private advancedOpen = false;
  private helpOpen = false;
  private priceShown = false;
  private thumbs: Partial<Record<PrizeModel, string>> = {};
  private undoDraft: Draft | null = null;
  private toastTimer = 0;
  private storeTimer = 0;
  private testTimer = 0;
  private dragFrom = -1;
  private photoInput = document.createElement('input');
  private fileInput = document.createElement('input');

  constructor(private hooks: PanelHooks) {
    this.panel.className = 'panel';
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-modal', 'false');
    this.panel.setAttribute('aria-labelledby', 'p-title');
    this.panel.hidden = true;
    this.main.className = 'p-main';
    this.toastEl.className = 'p-toast';
    this.toastEl.setAttribute('role', 'status');
    this.panel.append(this.main, this.toastEl);
    this.peekBack.type = 'button';
    this.peekBack.className = 'p-peek-back';
    this.peekBack.hidden = true;
    this.peekBack.addEventListener('click', () => this.peek(false));
    document.body.append(this.panel, this.peekBack);
    for (const [input, accept] of [[this.photoInput, 'image/*'], [this.fileInput, '.json,application/json']] as const) {
      input.type = 'file';
      input.accept = accept;
      input.hidden = true;
      document.body.append(input);
    }
    this.photoInput.addEventListener('change', () => void this.takePhoto());
    this.fileInput.addEventListener('change', () => void this.openFile());
    this.panel.addEventListener('submit', (e) => e.preventDefault());
    this.panel.addEventListener('input', (e) => this.onInput(e.target as HTMLElement, false));
    this.panel.addEventListener('change', (e) => this.onInput(e.target as HTMLElement, true));
    this.panel.addEventListener('click', (e) => {
      const el = (e.target as Element).closest<HTMLElement>('[data-do]');
      if (el) this.onAction(el.dataset.do!, Number(el.dataset.i ?? -1), el);
      else if (this.helpOpen && !(e.target as Element).closest('.p-pop')) this.toggleHelp(false);
    });
    this.panel.addEventListener('focusin', (e) => this.onFocus(e.target as HTMLElement));
    this.panel.addEventListener('focusout', (e) => {
      const id = (e.target as HTMLElement).id;
      if (!/^p-(name|price)$/.test(id) || this.touched.has(id)) return;
      this.touched.add(id);
      this.refreshErrors();
    });
    this.panel.addEventListener('toggle', (e) => {
      if ((e.target as HTMLElement).id === 'p-adv') this.advancedOpen = (e.target as HTMLDetailsElement).open;
    }, true);
    this.panel.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (this.helpOpen) this.toggleHelp(false, true);
      else this.close();
    });
    this.wireDrag();
    // Whatever happens to the page, what was typed is kept.
    window.addEventListener('pagehide', () => this.flush());
  }

  get isOpen(): boolean {
    return !this.panel.hidden;
  }

  /** Prizes still missing their name or price: the show can't start until they're done. */
  incomplete(): number {
    return this.draft.prizes.filter(isIncomplete).length;
  }

  /** Opens the panel; with `fixFirst`, straight on the first prize that needs finishing. */
  open(fixFirst = false): void {
    markWelcomed();
    this.pane = 'home';
    this.helpOpen = false;
    this.priceShown = false;
    this.touched.clear();
    const first = this.draft.prizes.findIndex(isIncomplete);
    if (fixFirst && first >= 0) {
      this.pane = 'prize';
      this.prizeIdx = first;
      this.showAllErrors = true;
    }
    this.panel.hidden = false;
    document.documentElement.classList.add('panel-open');
    this.render(undefined, true);
    if (this.pane === 'prize') {
      const field = missing(this.draft.prizes[first]).name ? 'p-name' : 'p-price';
      this.panel.querySelector<HTMLElement>(`#${field}`)?.focus();
    }
  }

  close(): void {
    if (!this.isOpen) return;
    this.flush();
    this.endTest();
    this.peek(false);
    this.panel.hidden = true;
    this.toast('');
    document.documentElement.classList.remove('panel-open');
    this.hooks.closed();
  }

  private get t(): Strings['setup'] {
    return stringsFor(this.draft.language).setup;
  }

  // -------------------------------------------------------------- saving

  /**
   * After every change: the show plays with it at once, and it is stored when
   * typing pauses. A prize still being written is stored as a draft and the
   * show keeps the last complete setup.
   */
  private commit(now = false): void {
    if (!this.incomplete()) this.hooks.apply(loadSettings(CONFIG, parseSettings(settingsOf(this.draft))));
    clearTimeout(this.storeTimer);
    if (now) this.flush();
    else this.storeTimer = window.setTimeout(() => this.flush(), STORE_DELAY);
  }

  private flush(): void {
    clearTimeout(this.storeTimer);
    this.storeTimer = 0;
    const complete = !this.incomplete();
    const stored = complete ? storeSetup(settingsOf(this.draft)) && storeDraft(null) : storeDraft(this.draft);
    if (!stored) this.toast(this.t.storageFull);
  }

  /** Something that can't be taken back by typing: it happens now, and Desfazer brings it back. */
  private withUndo(message: string, change: () => void): void {
    this.flush();
    const before = clone(this.draft);
    change();
    this.toast(message, before);
  }

  private toast(message: string, undo: Draft | null = null): void {
    clearTimeout(this.toastTimer);
    this.undoDraft = undo;
    this.toastEl.innerHTML = message
      ? `<p>${esc(message)}</p>${undo ? `<button type="button" class="p-link" data-undo>${esc(this.t.undo)}</button>` : ''}`
      : '';
    this.toastEl.classList.toggle('on', Boolean(message));
    this.toastEl.querySelector('[data-undo]')?.addEventListener('click', () => this.undo());
    if (message) {
      this.toastTimer = window.setTimeout(() => {
        // Never pull it away from under the keyboard.
        if (this.toastEl.contains(document.activeElement)) return;
        this.toast('');
      }, UNDO_MS);
    }
  }

  private undo(): void {
    if (!this.undoDraft) return;
    this.draft = this.undoDraft;
    this.undoDraft = null;
    this.toast('');
    if (this.pane === 'prize' && !this.draft.prizes[this.prizeIdx]) this.pane = 'prizes';
    this.commit(true);
    this.render('p-title');
  }

  // -------------------------------------------------------------- input

  private onInput(el: HTMLElement, committed: boolean): void {
    const d = this.draft;
    const input = el as HTMLInputElement;
    const { value, checked } = input;
    const p = d.prizes[this.prizeIdx];
    switch (el.id) {
      case 'p-edition':
      case 'p-occasion':
      case 'p-farewell': {
        if (committed) return;
        const key = el.id.slice(2) as 'edition' | 'occasion' | 'farewell';
        d[key] = value;
        d.example[key] = false;
        return this.commit();
      }
      case 'p-credit':
        d.showCredit = checked;
        return this.commit(true);
      case 'p-lang':
        d.language = value as Language;
        followLanguage(d);
        this.commit(true);
        return this.render('p-lang');
      case 'p-final':
        d.final = checked;
        this.commit(true);
        return this.render('p-final');
      case 'p-wheel':
        d.wheel = checked;
        this.commit(true);
        return this.render('p-wheel');
      case 'p-entrants':
        d.wheelEntrants = value as WheelRule;
        this.commit(true);
        return this.render('p-entrants');
      case 'p-name':
      case 'p-price':
        if (committed) return;
        d.example.prizes = false;
        p[el.id === 'p-name' ? 'name' : 'price'] = value;
        this.commit();
        this.refreshErrors();
        if (el.id === 'p-name') this.previewPrize();
        return;
    }
    if (!committed) return;
    if (input.name === 'preset') {
      d.preset = value as Preset;
      // A new preset brings its own rules.
      d.bidRule = d.wheel = d.final = undefined;
      this.commit(true);
      return this.render(el.id);
    }
    if (input.name === 'bidRule') {
      d.bidRule = value as BidRule;
      this.commit(true);
      return this.render(el.id);
    }
    if (input.name === 'stand') {
      d.example.prizes = false;
      if (value === 'photo') return;
      const hadPhoto = p.photo;
      p.model = value as PrizeModel;
      if (hadPhoto) {
        this.withUndo(this.t.prizes.removePhoto, () => delete p.photo);
      }
      this.commit(true);
      return this.render(el.id);
    }
  }

  private onAction(action: string, i: number, el: HTMLElement): void {
    const d = this.draft;
    const t = this.t;
    switch (action) {
      case 'close':
        return this.close();
      case 'go':
        return this.go(el.dataset.pane as Pane);
      case 'back':
        return this.go(this.pane === 'prize' ? 'prizes' : 'home', this.pane);
      case 'edit':
        this.prizeIdx = i;
        this.priceShown = false;
        return this.go('prize');
      case 'help':
        return this.toggleHelp(!this.helpOpen);
      case 'copy':
        return void this.copyAddress();
      case 'test':
        return this.startTest();
      case 'peek':
        return this.peek(true);
      case 'reset':
        return this.withUndo(t.resetDone, () => {
          clearSetup();
          storeDraft(null);
          const example = loadSettings();
          this.draft = draftFrom(example);
          this.hooks.apply(example);
          this.render('p-title');
        });
      case 'export':
        return this.exportFile();
      case 'import':
        this.fileInput.value = '';
        return this.fileInput.click();
      case 'add': {
        if (d.prizes.length >= MAX_PRIZES) return;
        d.example.prizes = false;
        d.prizes.push({ name: '', price: '', model: 'gift' });
        this.prizeIdx = d.prizes.length - 1;
        this.commit(true);
        this.go('prize');
        return this.panel.querySelector<HTMLElement>('#p-name')?.focus();
      }
      case 'up':
      case 'down': {
        const j = action === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= d.prizes.length) return;
        this.move(i, j);
        // Stay on the same button of the moved prize, or the other one at the end of the list.
        const edge = (action === 'up' && j === 0) || (action === 'down' && j === d.prizes.length - 1);
        return this.render(`p-${edge ? (action === 'up' ? 'down' : 'up') : action}-${j}`);
      }
      case 'remove': {
        if (d.prizes.length <= 1) return;
        const name = d.prizes[this.prizeIdx].name.trim() || t.prizes.number(this.prizeIdx + 1);
        this.withUndo(t.prizes.removed(name), () => {
          d.example.prizes = false;
          d.prizes.splice(this.prizeIdx, 1);
        });
        this.commit(true);
        return this.go('prizes');
      }
      case 'photo':
        this.photoInput.value = '';
        return this.photoInput.click();
      case 'unphoto':
        this.withUndo(t.prizes.removePhoto, () => {
          d.example.prizes = false;
          delete d.prizes[this.prizeIdx].photo;
        });
        this.commit(true);
        return this.render('p-photo');
      case 'reveal':
        this.priceShown = !this.priceShown;
        return this.render('p-reveal');
      case 'fewer':
      case 'more': {
        const n = d.contestantsPerRound + (action === 'more' ? 1 : -1);
        if (n < CONTESTANTS.min || n > CONTESTANTS.max) return;
        d.contestantsPerRound = n;
        this.commit(true);
        return this.render(`p-${action}`);
      }
    }
  }

  private go(pane: Pane, from?: Pane): void {
    if (this.pane === 'prize' && pane !== 'prize' && isIncomplete(this.draft.prizes[this.prizeIdx] ?? { name: 'x', price: '1', model: 'gift' })) {
      // Leaving a prize unfinished: the list says what's missing.
      this.showAllErrors = true;
    }
    this.pane = pane;
    this.helpOpen = false;
    this.touched.clear();
    // Back on the list or home, the focus goes to the row that was left.
    const row = from === 'prize' ? `p-edit-${this.prizeIdx}` : from ? `p-go-${from}` : undefined;
    this.render(row, !row);
  }

  private move(i: number, j: number): void {
    const d = this.draft;
    d.example.prizes = false;
    const [prize] = d.prizes.splice(i, 1);
    d.prizes.splice(j, 0, prize);
    this.commit(true);
  }

  /** Dragging a prize's row to another place in the list. */
  private wireDrag(): void {
    const rowOf = (e: Event) => (e.target as Element).closest<HTMLElement>('.p-prize[data-i]');
    this.panel.addEventListener('dragstart', (e) => {
      const row = rowOf(e);
      if (!row) return;
      this.dragFrom = Number(row.dataset.i);
      e.dataTransfer?.setData('text/plain', row.dataset.i!);
      row.classList.add('dragging');
    });
    this.panel.addEventListener('dragover', (e) => {
      const row = rowOf(e);
      if (!row || this.dragFrom < 0) return;
      e.preventDefault();
      this.panel.querySelectorAll('.p-prize.drop').forEach((r) => r !== row && r.classList.remove('drop'));
      row.classList.add('drop');
    });
    this.panel.addEventListener('drop', (e) => {
      const row = rowOf(e);
      if (!row || this.dragFrom < 0) return;
      e.preventDefault();
      const to = Number(row.dataset.i);
      if (to !== this.dragFrom) this.move(this.dragFrom, to);
      this.dragFrom = -1;
      this.render(`p-edit-${to}`);
    });
    this.panel.addEventListener('dragend', () => {
      this.dragFrom = -1;
      this.panel.querySelectorAll('.dragging, .drop').forEach((r) => r.classList.remove('dragging', 'drop'));
    });
  }

  private async takePhoto(): Promise<void> {
    const file = this.photoInput.files?.[0];
    const p = this.draft.prizes[this.prizeIdx];
    if (!file || !p) return;
    try {
      p.photo = await shrinkPhoto(file);
      this.draft.example.prizes = false;
      this.commit(true);
    } catch {
      this.toast(this.t.prizes.photoError);
    }
    this.render('p-photo');
  }

  private async openFile(): Promise<void> {
    const file = this.fileInput.files?.[0];
    if (!file) return;
    const read = readSetupFile(await file.text());
    if ('error' in read) return this.toast(this.t.file[read.error]);
    const opened = loadSettings(CONFIG, { ...read.settings, language: read.settings.language ?? this.draft.language });
    this.withUndo(stringsFor(opened.language).setup.file.opened, () => {
      this.draft = draftFrom(opened);
    });
    this.commit(true);
    this.render('p-import');
  }

  private exportFile(): void {
    this.flush();
    const blob = new Blob([setupFile(settingsOf(this.draft))], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'acerta-no-preco.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  private toggleHelp(open: boolean, refocus = false): void {
    this.helpOpen = open;
    const button = this.panel.querySelector<HTMLElement>('#p-help-btn');
    const pop = this.panel.querySelector<HTMLElement>('#p-help');
    button?.setAttribute('aria-expanded', String(open));
    if (pop) pop.hidden = !open;
    if (open) pop?.querySelector<HTMLElement>('#p-copy')?.focus();
    else if (refocus) button?.focus();
  }

  private async copyAddress(): Promise<void> {
    const note = this.panel.querySelector('#p-copied');
    try {
      await navigator.clipboard.writeText(FEEDBACK);
      if (note) note.textContent = this.t.help.copied;
    } catch {
      // No clipboard (an old browser, or a page not served over https): select it to copy by hand.
      const address = this.panel.querySelector('#p-address');
      if (address) getSelection()?.selectAllChildren(address);
    }
  }

  /** Testar som e imagem: the stage full size for a few seconds, with a sound and confetti. */
  private startTest(): void {
    document.documentElement.classList.add('panel-testing');
    this.hooks.test();
    const end = () => this.endTest(true);
    this.testTimer = window.setTimeout(end, TEST_MS);
    // Any key or click ends it early.
    setTimeout(() => {
      window.addEventListener('keydown', end, { once: true });
      window.addEventListener('pointerdown', end, { once: true });
    });
  }

  private endTest(refocus = false): void {
    if (!document.documentElement.classList.contains('panel-testing')) return;
    clearTimeout(this.testTimer);
    document.documentElement.classList.remove('panel-testing');
    if (refocus) this.panel.querySelector<HTMLElement>('#p-test')?.focus();
  }

  /** On a phone the panel fills the screen: this shows the stage, with a button back. */
  private peek(on: boolean): void {
    document.documentElement.classList.toggle('panel-peek', on);
    this.peekBack.hidden = !on;
    this.peekBack.textContent = this.t.backToPanel;
    if (on) this.peekBack.focus();
    else if (this.isOpen) this.panel.querySelector<HTMLElement>('#p-peek')?.focus();
  }

  // ------------------------------------------------------------ preview

  /** The stage follows what is being edited. */
  private onFocus(el: HTMLElement): void {
    if (this.pane === 'event') {
      if (el.id === 'p-farewell') return this.hooks.preview({ kind: 'farewell' });
      const line = el.id === 'p-edition' ? 'edition' : el.id === 'p-occasion' ? 'occasion' : undefined;
      return this.hooks.preview({ kind: 'title', line });
    }
    if (this.pane === 'prizes') {
      const row = el.closest<HTMLElement>('.p-prize[data-i]');
      if (row) this.previewPrize(Number(row.dataset.i));
    }
  }

  private previewPane(): void {
    if (this.pane === 'rules') return this.hooks.preview({ kind: 'order' });
    if (this.pane === 'prizes') return this.previewPrize(0);
    if (this.pane === 'prize') return this.previewPrize();
    this.hooks.preview({ kind: 'title' });
  }

  private previewPrize(i = this.prizeIdx): void {
    const p = this.draft.prizes[i];
    if (!p) return;
    // The banner the show itself will use for this round.
    const game = stringsFor(this.draft.language);
    const label = rulesOf(this.draft).final && i === this.draft.prizes.length - 1 ? game.final : game.prizeNumber(i + 1);
    this.hooks.preview({ kind: 'prize', prize: { model: p.model, photo: p.photo }, name: p.name.trim(), label });
  }

  private roundLabel(i: number): string {
    const t = this.t.prizes;
    return rulesOf(this.draft).final && i === this.draft.prizes.length - 1 ? t.finalLabel : t.round(i + 1);
  }

  // ------------------------------------------------------------- render

  /** Shows or clears the messages of the prize being edited without rebuilding it, so typing isn't interrupted. */
  private refreshErrors(): void {
    const p = this.draft.prizes[this.prizeIdx];
    if (this.pane !== 'prize' || !p) return;
    const m = missing(p);
    const t = this.t.prizes;
    for (const [id, bad, message] of [['p-name', m.name, t.nameError], ['p-price', m.price, t.priceError]] as const) {
      const show = bad && (this.showAllErrors || this.touched.has(id));
      const input = this.panel.querySelector(`#${id}`);
      const note = this.panel.querySelector(`#${id}-err`);
      if (show) input?.setAttribute('aria-invalid', 'true');
      else input?.removeAttribute('aria-invalid');
      if (note) note.textContent = show ? message : '';
    }
  }

  /** Rebuilds the panel, then puts the focus back where it was (or on `focus`). */
  private render(focus?: string, toTitle = false): void {
    const keep = focus ?? (this.panel.contains(document.activeElement) ? document.activeElement?.id : undefined);
    const body = this.main.querySelector('.p-body');
    const scroll = toTitle ? 0 : body?.scrollTop ?? 0;
    this.panel.lang = this.draft.language;
    this.main.innerHTML = this.view();
    const next = this.main.querySelector<HTMLElement>('.p-body');
    if (next) {
      next.scrollTop = scroll;
      this.watchScroll(next);
    }
    this.refreshErrors();
    const target = toTitle ? this.main.querySelector<HTMLElement>('#p-title') : keep ? this.main.querySelector<HTMLElement>(`#${keep}`) : null;
    target?.focus({ preventScroll: true });
    target?.closest('.p-field, .p-check, .p-card, .p-prize, .p-row')?.scrollIntoView({ block: 'nearest' });
    if (this.pane === 'prize') void this.loadThumbs();
    this.previewPane();
  }

  /** Shadows at the edges say there is more to scroll (macOS hides scroll bars). */
  private watchScroll(body: HTMLElement): void {
    const update = () => {
      body.classList.toggle('more-above', body.scrollTop > 2);
      body.classList.toggle('more-below', body.scrollTop + body.clientHeight < body.scrollHeight - 2);
    };
    body.addEventListener('scroll', update, { passive: true });
    // The content grows too (Afinar as regras opening, an error appearing), not only the panel.
    this.scrollWatch?.disconnect();
    this.scrollWatch = new ResizeObserver(update);
    this.scrollWatch.observe(body);
    for (const child of body.children) this.scrollWatch.observe(child);
    update();
  }

  private async loadThumbs(): Promise<void> {
    if (Object.keys(this.thumbs).length) return;
    this.thumbs = await modelThumbs(MODELS);
    if (this.pane !== 'prize') return;
    for (const m of MODELS) {
      const img = this.panel.querySelector<HTMLImageElement>(`#p-thumb-${m}`);
      if (img && this.thumbs[m]) img.src = this.thumbs[m]!;
    }
  }

  private view(): string {
    const t = this.t;
    const titles: Record<Exclude<Pane, 'home' | 'prize'>, string> = {
      event: t.event.title,
      rules: t.rules.title,
      prizes: t.prizes.title,
      file: t.file.title,
    };
    const p = this.draft.prizes[this.prizeIdx];
    const title =
      this.pane === 'home' ? t.title : this.pane === 'prize' ? p?.name.trim() || t.prizes.number(this.prizeIdx + 1) : titles[this.pane];
    const back =
      this.pane === 'home'
        ? ''
        : `<button type="button" class="p-back" id="p-back" data-do="back" aria-label="${esc(t.back)}">${icon('back')}</button>`;
    const body =
      this.pane === 'home' ? this.home()
      : this.pane === 'event' ? this.eventPane()
      : this.pane === 'rules' ? this.rulesPane()
      : this.pane === 'prizes' ? this.prizesPane()
      : this.pane === 'prize' ? this.prizePane()
      : this.filePane();
    return `
      <header class="p-head">
        ${back}
        <h2 id="p-title" tabindex="-1">${esc(title)}</h2>
        <button type="button" class="p-ghost p-peek" id="p-peek" data-do="peek">${icon('eye')}<span class="p-peek-text">${esc(t.viewStage)}</span></button>
        <button type="button" class="p-done" id="p-done" data-do="close">${esc(t.done)}</button>
      </header>
      <form class="p-body" novalidate>${body}</form>
      ${this.pane === 'home' ? this.footer() : ''}`;
  }

  private home(): string {
    const { t, draft: d } = this;
    const game = this.hooks.game();
    const incomplete = this.incomplete();
    const row = (pane: Pane, iconName: keyof typeof ICONS, title: string, summary: string, issue = '') => `
      <li><button type="button" class="p-row" id="p-go-${pane}" data-do="go" data-pane="${pane}">
        ${icon(iconName)}
        <span class="p-row-text"><b>${esc(title)}</b><small>${esc(summary)}</small>${issue ? `<small class="p-issue">${esc(issue)}</small>` : ''}</span>
        ${icon('next')}
      </button></li>`;
    const event = [d.edition, d.occasion].map((s) => s.trim()).filter(Boolean);
    return `
      <p class="p-lede">${esc(t.autosave)}</p>
      ${game === 'kept' ? `<p class="p-note">${esc(t.gameKept)}</p>` : game === 'lost' ? `<p class="p-note warn">${esc(t.gameLost)}</p>` : ''}
      <ul class="p-rows">
        ${row('event', 'event', t.event.title, t.summaries.event(event))}
        ${row('rules', 'rules', t.rules.title, t.summaries.rules(t.rules.presets[d.preset][0], d.contestantsPerRound))}
        ${row('prizes', 'prizes', t.prizes.title, t.summaries.prizes(d.prizes.length, rulesOf(d).final), incomplete ? t.incomplete(incomplete) : '')}
        ${row('file', 'file', t.file.title, t.summaries.file)}
      </ul>
      <div class="p-test-box">
        <button type="button" class="p-ghost" id="p-test" data-do="test" aria-describedby="p-test-hint">${icon('test')}${esc(t.test)}</button>
        <p class="p-hint" id="p-test-hint">${esc(t.testHint)}</p>
      </div>`;
  }

  private footer(): string {
    const t = this.t;
    const anchor = this.draft.language.startsWith('pt') ? '#como-usar' : '#run-it-at-your-event';
    return `
      <footer class="p-foot">
        <div class="p-help-wrap">
          <button type="button" class="p-link" id="p-help-btn" data-do="help" aria-expanded="${this.helpOpen}" aria-controls="p-help">${esc(t.help.open)}</button>
          <div class="p-pop" id="p-help" role="group" aria-labelledby="p-help-title"${this.helpOpen ? '' : ' hidden'}>
            <h3 id="p-help-title">${esc(t.help.title)}</h3>
            <p>${esc(t.help.text)}</p>
            <div class="p-copy">
              <span id="p-address">${FEEDBACK}</span>
              <button type="button" class="p-btn small" id="p-copy" data-do="copy">${esc(t.help.copy)}</button>
            </div>
            <p class="p-hint" id="p-copied" role="status"></p>
            <a href="${GUIDE}${anchor}" target="_blank" rel="noopener">${esc(t.help.guide)}<span aria-hidden="true"> ↗</span></a>
          </div>
        </div>
        <button type="button" class="p-link muted" id="p-reset" data-do="reset">${esc(t.reset)}</button>
      </footer>`;
  }

  private field(id: string, label: string, value: string, hint = '', attrs = ''): string {
    return `<div class="p-field">
      <label for="${id}">${esc(label)}</label>
      <input id="${id}" value="${esc(value)}" ${hint ? `aria-describedby="${id}-hint"` : ''} ${attrs} />
      ${hint ? `<p class="p-hint" id="${id}-hint">${esc(hint)}</p>` : ''}
    </div>`;
  }

  private eventPane(): string {
    const { t, draft: d } = this;
    const languages = LANGUAGES.map(
      (l) => `<option value="${l.code}"${l.code === d.language ? ' selected' : ''}>${esc(l.name)}${l.beta ? ` (${t.beta})` : ''}</option>`,
    ).join('');
    return `
      ${this.field('p-edition', t.event.edition, d.edition, t.event.editionHint, 'maxlength="80" autocomplete="off"')}
      ${this.field('p-occasion', t.event.occasion, d.occasion, t.event.occasionHint, 'maxlength="80" autocomplete="off"')}
      ${this.field('p-farewell', t.event.farewell, d.farewell, t.event.farewellHint, 'maxlength="80" autocomplete="off"')}
      <hr />
      <div class="p-field">
        <label for="p-lang">${esc(t.language)}</label>
        <select id="p-lang">${languages}</select>
      </div>
      <label class="p-check"><input type="checkbox" id="p-credit"${d.showCredit ? ' checked' : ''} /> ${esc(t.event.credit)}</label>`;
  }

  private rulesPane(): string {
    const { t, draft: d } = this;
    const presets = PRESET_IDS.map((id) => {
      const [name, hint] = t.rules.presets[id];
      return `<label class="p-card">
        <input type="radio" name="preset" id="p-preset-${id}" value="${id}"${d.preset === id ? ' checked' : ''} aria-describedby="p-preset-${id}-hint" />
        <span><b>${esc(name)}</b><small id="p-preset-${id}-hint">${esc(hint)}</small></span>
      </label>`;
    }).join('');
    const rules = chosen(d);
    const resolved = rulesOf(d);
    const n = d.contestantsPerRound;
    const bidRules = (['under', 'closest'] as BidRule[])
      .map((r) => `<label class="p-check"><input type="radio" name="bidRule" id="p-bid-${r}" value="${r}"${rules.bidRule === r ? ' checked' : ''} /> ${esc(t.rules[r])}</label>`)
      .join('');
    const entrants = WHEEL_RULES.map(
      (r) => `<option value="${r}"${d.wheelEntrants === r ? ' selected' : ''}>${esc(t.rules.entrants[r])}</option>`,
    ).join('');
    const finalNote = rules.final && !resolved.final ? `<p class="p-note">${esc(t.rules.finalNeeds(rules.wheel ? 2 : 3))}</p>` : '';
    return `
      <fieldset class="p-cards">
        <legend>${esc(t.rules.legend)}</legend>
        ${presets}
      </fieldset>
      ${finalNote}
      <div class="p-stepper-row">
        <span id="p-perround-label">${esc(t.rules.perRound)}</span>
        <div class="p-stepper" role="group" aria-labelledby="p-perround-label">
          <button type="button" id="p-fewer" data-do="fewer" aria-label="${esc(t.rules.fewer)}"${n <= CONTESTANTS.min ? ' disabled' : ''}>−</button>
          <output aria-live="polite">${n}</output>
          <button type="button" id="p-more" data-do="more" aria-label="${esc(t.rules.more)}"${n >= CONTESTANTS.max ? ' disabled' : ''}>+</button>
        </div>
      </div>
      <details id="p-adv"${this.advancedOpen ? ' open' : ''}>
        <summary>${esc(t.rules.advanced)}</summary>
        <fieldset class="p-group">
          <legend>${esc(t.rules.bidRule)}</legend>
          ${bidRules}
        </fieldset>
        <label class="p-check"><input type="checkbox" id="p-final"${rules.final ? ' checked' : ''} /> ${esc(t.rules.final)}</label>
        <label class="p-check"><input type="checkbox" id="p-wheel"${rules.wheel && rules.final ? ' checked' : ''}${rules.final ? '' : ' disabled'} /> ${esc(t.rules.wheel)}</label>
        <div class="p-field">
          <label for="p-entrants">${esc(t.rules.wheelEntrants)}</label>
          <select id="p-entrants"${rules.wheel && rules.final ? '' : ' disabled'}>${entrants}</select>
        </div>
      </details>`;
  }

  private prizesPane(): string {
    const { t, draft: d } = this;
    const last = d.prizes.length - 1;
    const rows = d.prizes.map((p, i) => {
      const who = p.name.trim() || t.prizes.number(i + 1);
      const m = missing(p);
      const issue = m.name ? t.prizes.noName : m.price ? t.prizes.noPrice : '';
      const thumb = p.photo ? `<img src="${p.photo}" alt="" />` : `<span class="p-thumb-model">${esc(t.prizes.models[p.model])}</span>`;
      return `<li class="p-prize${issue ? ' bad' : ''}" data-i="${i}" draggable="true">
        <span class="p-grip" aria-hidden="true">${icon('grip')}</span>
        <span class="p-thumb" aria-hidden="true">${thumb}</span>
        <button type="button" class="p-prize-edit" id="p-edit-${i}" data-do="edit" data-i="${i}">
          <b>${esc(who)}</b>
          <small>${esc(this.roundLabel(i))} · ${issue ? `<span class="p-issue">${esc(issue)}</span>` : '€ ••••'}</small>
        </button>
        <span class="p-order">
          <button type="button" id="p-up-${i}" data-do="up" data-i="${i}"${i === 0 ? ' disabled' : ''} aria-label="${esc(`${t.prizes.moveUp}: ${who}`)}">${icon('up')}</button>
          <button type="button" id="p-down-${i}" data-do="down" data-i="${i}"${i === last ? ' disabled' : ''} aria-label="${esc(`${t.prizes.moveDown}: ${who}`)}">${icon('down')}</button>
        </span>
      </li>`;
    }).join('');
    const full = d.prizes.length >= MAX_PRIZES;
    return `
      <p class="p-secret">${esc(t.prizes.secret)}</p>
      <p class="p-hint">${esc(t.prizes.intro)}</p>
      <ol class="p-prizes">${rows}</ol>
      <button type="button" class="p-add" id="p-add" data-do="add"${full ? ' disabled aria-describedby="p-max"' : ''}>${icon('plus')}${esc(t.prizes.add)}</button>
      ${full ? `<p class="p-hint" id="p-max">${esc(t.prizes.max(MAX_PRIZES))}</p>` : ''}`;
  }

  private prizePane(): string {
    const { t, draft: d } = this;
    const p = d.prizes[this.prizeIdx];
    if (!p) return '';
    const tile = (value: string, label: string, img: string, checked: boolean) => `
      <label class="p-tile">
        <input type="radio" name="stand" id="p-stand-${value}" value="${value}"${checked ? ' checked' : ''} />
        <span class="p-tile-img">${img}</span>
        <span>${esc(label)}</span>
      </label>`;
    const photoTile = p.photo
      ? tile('photo', t.prizes.photo, `<img src="${p.photo}" alt="" />`, true)
      : `<button type="button" class="p-tile add" id="p-photo" data-do="photo"><span class="p-tile-img">${icon('plus')}</span><span>${esc(t.prizes.photo)}</span></button>`;
    const models = MODELS.map((m) =>
      tile(m, t.prizes.models[m], `<img id="p-thumb-${m}" alt=""${this.thumbs[m] ? ` src="${this.thumbs[m]}"` : ''} />`, !p.photo && p.model === m),
    ).join('');
    const photoActions = p.photo
      ? `<div class="p-photo-actions">
          <button type="button" class="p-link" id="p-photo" data-do="photo">${esc(t.prizes.changePhoto)}</button>
          <button type="button" class="p-link" id="p-unphoto" data-do="unphoto">${esc(t.prizes.removePhoto)}</button>
        </div>`
      : '';
    return `
      <div class="p-field">
        <label for="p-name">${esc(t.prizes.name)}</label>
        <input id="p-name" value="${esc(p.name)}" maxlength="60" autocomplete="off" aria-describedby="p-name-err" />
        <p class="p-error" id="p-name-err"></p>
      </div>
      <div class="p-field">
        <label for="p-price">${esc(t.prizes.price)}</label>
        <div class="p-price">
          <input id="p-price" value="${esc(p.price)}" inputmode="decimal" autocomplete="off" spellcheck="false" class="${this.priceShown ? '' : 'masked'}" aria-describedby="p-price-err p-price-hint" />
          <button type="button" class="p-ghost" id="p-reveal" data-do="reveal" aria-pressed="${this.priceShown}">${esc(this.priceShown ? t.prizes.hide : t.prizes.show)}</button>
        </div>
        <p class="p-error" id="p-price-err"></p>
        <p class="p-hint" id="p-price-hint">${esc(t.prizes.priceHidden)}</p>
      </div>
      <fieldset class="p-stand">
        <legend>${esc(t.prizes.stand)}</legend>
        <div class="p-tiles">${photoTile}${models}</div>
        ${photoActions}
        <p class="p-hint">${esc(t.prizes.standHint)}</p>
      </fieldset>
      <button type="button" class="p-link danger" id="p-remove" data-do="remove"${d.prizes.length <= 1 ? ' disabled' : ''}>${esc(t.prizes.remove)}</button>`;
  }

  private filePane(): string {
    const t = this.t;
    return `
      <p>${esc(t.file.intro)}</p>
      <div class="p-file-actions">
        <button type="button" class="p-btn" id="p-export" data-do="export">${esc(t.file.export)}</button>
        <button type="button" class="p-ghost" id="p-import" data-do="import" aria-describedby="p-import-hint">${esc(t.file.import)}</button>
        <p class="p-hint" id="p-import-hint">${esc(t.file.importHint)}</p>
      </div>`;
  }
}
