import { stringsFor } from './i18n/languages';
import type { Strings } from './i18n/pt-PT';
import { SETTINGS } from './settings';

/**
 * Every word on screen, in the game's language. The text itself lives in
 * src/i18n/, one file per language. Follows the language when Personalizar
 * changes it (see followLanguage).
 */
export let STRINGS: Strings = stringsFor(SETTINGS.language);

export function followLanguage(): void {
  STRINGS = stringsFor(SETTINGS.language);
}
