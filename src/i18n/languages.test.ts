import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { loadSettings } from '../settings';
import { detectLanguage, LANGUAGES, stringsFor } from './languages';
import { ptPT } from './pt-PT';

describe('detectLanguage', () => {
  it('follows the browser, in order of preference', () => {
    expect(detectLanguage(['pt-PT', 'en'])).toBe('pt-PT');
    expect(detectLanguage(['pt'])).toBe('pt-PT');
    expect(detectLanguage(['pt-BR'])).toBe('pt-BR');
    expect(detectLanguage(['es-MX'])).toBe('es');
    expect(detectLanguage(['en-US', 'pt-PT'])).toBe('en');
    expect(detectLanguage(['fr-FR', 'es'])).toBe('es');
  });
  it('is English for a language the game does not speak, and pt-PT with no preference', () => {
    expect(detectLanguage(['fr-FR'])).toBe('en');
    expect(detectLanguage([])).toBe('pt-PT');
  });
});

describe('every language', () => {
  for (const { code } of LANGUAGES) {
    const t = stringsFor(code);
    it(`${code} keeps the game's name`, () => {
      expect([t.titleTop, t.titleMain, t.titleAlt]).toEqual([ptPT.titleTop, ptPT.titleMain, ptPT.titleAlt]);
    });
    it(`${code} has the same example prices`, () => {
      expect(t.demo.prizes.map((p) => [p.price, p.model])).toEqual(ptPT.demo.prizes.map((p) => [p.price, p.model]));
    });
  }
  it('writes prices the way each language does', () => {
    expect(stringsFor('pt-PT').money(1205)).toBe('12,05 €');
    expect(stringsFor('es').money(500)).toBe('5,00 €');
    expect(stringsFor('en').money(1205)).toBe('€12.05');
  });
});

describe('settings and language', () => {
  it('follows the browser unless a language is set', () => {
    expect(loadSettings(CONFIG, null, ['es-ES']).language).toBe('es');
    expect(loadSettings({ ...CONFIG, language: 'en' }, null, ['es-ES']).language).toBe('en');
  });
  it("fills the event's words and prizes from the language's example when they are left out", () => {
    const s = loadSettings(CONFIG, null, ['en']);
    expect(s.occasion).toBe('Community Party');
    expect(s.prizes[0].name).toBe('Christmas Balloon');
  });
  it('keeps what the organiser wrote, even an empty line', () => {
    const s = loadSettings({ ...CONFIG, occasion: '', prizes: [{ name: 'Bola', price: 5, model: 'gift' }] }, null, ['en']);
    expect(s.occasion).toBe('');
    expect(s.prizes).toEqual([{ name: 'Bola', price: 5, model: 'gift' }]);
  });
});
