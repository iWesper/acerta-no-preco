import { stringsFor } from './i18n/languages';
import { SETTINGS } from './settings';

/**
 * Every word on screen, in the game's language. The text itself lives in
 * src/i18n/, one file per language.
 */
export const STRINGS = stringsFor(SETTINGS.language);
