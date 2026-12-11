import { CONFIG, type GameConfig, type Prize, type PrizeModel } from './config';
import type { BidRule, WheelRule } from './game';
import { browserLanguages, detectLanguage, LANGUAGE_CODES, stringsFor, type Language } from './i18n/languages';
import { PRESET_IDS, resolveRules, type Preset, type Rules } from './rules';

/**
 * The settings a game is played with: config.ts gives the defaults, and a setup
 * saved in this browser goes on top. Everything read from storage (or, later,
 * from a setup file) is checked field by field; anything unexpected is dropped
 * and the default stays.
 */

export const SETUP_KEY = 'acerta-no-preco:setup';
export const SETUP_APP = 'acerta-no-preco';
export const SETUP_VERSION = 1;

const MODELS: PrizeModel[] = ['gift', 'basket', 'envelope', 'wine', 'balloon', 'stand', 'platter'];
/** A photo kept in the browser: a reduced image, never anything from the web. */
const PHOTO_DATA = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
const MAX_PHOTO = 1_500_000;
const BID_RULES: BidRule[] = ['under', 'closest'];
const WHEEL_RULES: WheelRule[] = ['runnerUp', 'losers', 'everyone'];
export const CONTESTANTS = { min: 2, max: 5 };
export const MAX_PRIZES = 12;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
const oneOf = <T extends string>(v: unknown, list: readonly T[]) => (list.includes(v as T) ? (v as T) : undefined);
const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined);

/** Only a file that ships with the game: no web addresses, no leaving public/. */
function localPath(v: unknown): string | undefined {
  const s = text(v, 200);
  if (s === undefined) return undefined;
  return s === '' || (/^[\w\-./]+$/.test(s) && !s.startsWith('/') && !s.includes('..')) ? s : undefined;
}

function prize(v: unknown): Prize | null {
  if (!isRecord(v)) return null;
  const name = text(v.name, 60);
  const price = typeof v.price === 'number' && Number.isFinite(v.price) ? Math.round(v.price * 100) / 100 : NaN;
  if (!name || !(price > 0 && price < 100_000)) return null;
  const out: Prize = { name, price, model: oneOf(v.model, MODELS) ?? 'gift' };
  const photo = photoSource(v.photo);
  if (photo) out.photo = photo;
  return out;
}

/** A photo is a file that ships with the game, or an image stored in the browser. */
function photoSource(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v) return undefined;
  if (v.startsWith('data:')) return v.length <= MAX_PHOTO && PHOTO_DATA.test(v) ? v : undefined;
  return localPath(v) || undefined;
}

/** The valid fields of a stored setup; anything else is left out. */
export function parseSettings(raw: unknown): Partial<GameConfig> {
  if (!isRecord(raw)) return {};
  const out: Partial<GameConfig> = {};
  const set = <K extends keyof GameConfig>(key: K, value: GameConfig[K] | undefined) => {
    if (value !== undefined) out[key] = value;
  };
  set('language', oneOf(raw.language, LANGUAGE_CODES));
  set('edition', text(raw.edition, 80));
  set('occasion', text(raw.occasion, 80));
  set('farewell', text(raw.farewell, 80));
  set('logoImage', localPath(raw.logoImage));
  set('logoCutout', bool(raw.logoCutout));
  set('showCredit', bool(raw.showCredit));
  set('preset', oneOf(raw.preset, PRESET_IDS));
  set('bidRule', oneOf(raw.bidRule, BID_RULES));
  set('wheel', bool(raw.wheel));
  set('final', bool(raw.final));
  set('wheelEntrants', oneOf(raw.wheelEntrants, WHEEL_RULES));
  const n = raw.contestantsPerRound;
  if (Number.isInteger(n) && (n as number) >= CONTESTANTS.min && (n as number) <= CONTESTANTS.max) {
    out.contestantsPerRound = n as number;
  }
  if (Array.isArray(raw.prizes)) {
    const prizes = raw.prizes.slice(0, MAX_PRIZES).map(prize);
    if (prizes.length && prizes.every((p) => p)) out.prizes = prizes as Prize[];
  }
  return out;
}

/** A setup file, or why it can't be used: not one of ours, or made by a newer version. */
export function readSetupFile(raw: string): { settings: Partial<GameConfig> } | { error: 'notASetup' | 'newer' } {
  let file: unknown;
  try {
    file = JSON.parse(raw);
  } catch {
    return { error: 'notASetup' };
  }
  if (!isRecord(file) || file.app !== SETUP_APP || typeof file.version !== 'number') return { error: 'notASetup' };
  if (file.version > SETUP_VERSION) return { error: 'newer' };
  return { settings: parseSettings(file.settings) };
}

/** The settings inside a stored setup, or null when it is missing or not ours. */
export function readSetup(raw: string | null): Partial<GameConfig> | null {
  if (!raw) return null;
  const read = readSetupFile(raw);
  return 'settings' in read ? read.settings : null;
}

/** A setup as it is stored and as it is saved to a file. */
export const setupFile = (settings: Partial<GameConfig>): string =>
  JSON.stringify({ app: SETUP_APP, version: SETUP_VERSION, settings });

/** Keeps a setup in this browser; false when there is no room for it (photos take the most). */
export function storeSetup(settings: Partial<GameConfig>): boolean {
  try {
    localStorage.setItem(SETUP_KEY, setupFile(settings));
    return true;
  } catch {
    return false;
  }
}

/** Forgets the stored setup, back to config.ts. */
export function clearSetup(): void {
  try {
    localStorage.removeItem(SETUP_KEY);
  } catch {
    // Nothing stored, or storage is off: the defaults apply either way.
  }
}

export const hasStoredSetup = (): boolean => storedSetup() !== null;

function storedSetup(): Partial<GameConfig> | null {
  try {
    return readSetup(localStorage.getItem(SETUP_KEY));
  } catch {
    return null;
  }
}

/** The settings a game is played with: everything has a value. */
export type Settings = GameConfig & Required<Pick<GameConfig, 'language' | 'edition' | 'occasion' | 'farewell' | 'prizes'>>;

/**
 * config.ts with the stored setup on top. The language follows the browser
 * unless one is chosen, and anything about the event still missing comes from
 * that language's example.
 */
export function loadSettings(
  defaults: GameConfig = CONFIG,
  stored = storedSetup(),
  preferred: readonly string[] = browserLanguages(),
): Settings {
  const merged = { ...defaults, ...stored };
  const language: Language = merged.language ?? detectLanguage(preferred);
  const demo = stringsFor(language).demo;
  return {
    ...merged,
    language,
    edition: merged.edition ?? demo.edition,
    occasion: merged.occasion ?? demo.occasion,
    farewell: merged.farewell ?? demo.farewell,
    prizes: merged.prizes?.length ? merged.prizes : demo.prizes,
  };
}

/** The settings the game plays with. Changed in place by Personalizar, through applySettings. */
export let SETTINGS: Settings = loadSettings();
export let RULES: Rules = resolveRules(SETTINGS, SETTINGS.prizes.length);

/** Plays from now on with what is stored (Personalizar saves as you go, then calls this). */
export function applySettings(next: Settings = loadSettings()): void {
  SETTINGS = next;
  RULES = resolveRules(SETTINGS, SETTINGS.prizes.length);
}

/**
 * Edits in progress that can't be played yet (a prize with no name or price).
 * They are kept apart from the setup, so the game never plays a half-written prize.
 */
export const DRAFT_KEY = 'acerta-no-preco:draft';

export function readDraft(): unknown {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function storeDraft(draft: unknown | null): boolean {
  try {
    if (draft === null) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}
export type { Preset };
