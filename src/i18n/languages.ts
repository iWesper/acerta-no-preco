import { en } from './en';
import { es } from './es';
import { ptBR } from './pt-BR';
import { ptPT, type Strings } from './pt-PT';

export type Language = 'pt-PT' | 'pt-BR' | 'es' | 'en';

/**
 * The languages the game speaks, named in their own language. A beta language
 * is complete but has not yet been checked by a native speaker.
 */
export const LANGUAGES: readonly { code: Language; name: string; beta: boolean }[] = [
  { code: 'pt-PT', name: 'Português (Portugal)', beta: false },
  { code: 'pt-BR', name: 'Português (Brasil)', beta: true },
  { code: 'es', name: 'Español', beta: true },
  { code: 'en', name: 'English', beta: false },
];

const STRINGS: Record<Language, Strings> = { 'pt-PT': ptPT, 'pt-BR': ptBR, es, en };

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);

export const stringsFor = (language: Language): Strings => STRINGS[language];

/**
 * Picks the game's language from the browser's preferred languages, in order.
 * Portuguese from Brazil gets pt-BR, any other Portuguese pt-PT. A browser in
 * a language the game doesn't speak gets English; no preference at all gets
 * pt-PT.
 */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const lower = tag.toLowerCase();
    if (lower === 'pt-br') return 'pt-BR';
    if (lower === 'pt' || lower.startsWith('pt-')) return 'pt-PT';
    if (lower === 'es' || lower.startsWith('es-')) return 'es';
    if (lower === 'en' || lower.startsWith('en-')) return 'en';
  }
  return preferred.length > 0 ? 'en' : 'pt-PT';
}

/** The browser's preferred languages, or none where the browser doesn't say. */
export function browserLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length ? navigator.languages : navigator.language ? [navigator.language] : [];
}
