import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { loadSettings, parseSettings, readSetup, SETUP_APP } from './settings';

const file = (settings: unknown, version = 1, app = SETUP_APP) => JSON.stringify({ app, version, settings });

describe('settings', () => {
  it('config.ts alone when nothing is stored', () => {
    expect(loadSettings(CONFIG, null)).toEqual(CONFIG);
  });
  it('a stored setup goes on top of config.ts', () => {
    const s = loadSettings(CONFIG, readSetup(file({ preset: 'miudos', occasion: 'Festa' })));
    expect(s.preset).toBe('miudos');
    expect(s.occasion).toBe('Festa');
    expect(s.prizes).toEqual(CONFIG.prizes);
  });
  it('ignores a setup from another app, a newer version, or broken JSON', () => {
    expect(readSetup(file({ preset: 'miudos' }, 1, 'other'))).toBeNull();
    expect(readSetup(file({ preset: 'miudos' }, 99))).toBeNull();
    expect(readSetup('{nope')).toBeNull();
  });
  it('drops fields with the wrong type or value', () => {
    expect(parseSettings({ preset: 'turbo', wheel: 'yes', contestantsPerRound: 9, bidRule: 'closest' })).toEqual({ bidRule: 'closest' });
  });
  it('keeps the prizes only when every one is valid', () => {
    expect(parseSettings({ prizes: [{ name: 'Cesta', price: 20 }] }).prizes).toEqual([{ name: 'Cesta', price: 20, model: 'gift' }]);
    expect(parseSettings({ prizes: [{ name: 'Cesta', price: 20 }, { name: '', price: 5 }] }).prizes).toBeUndefined();
    expect(parseSettings({ prizes: [] }).prizes).toBeUndefined();
  });
  it('a logo can only be a file that ships with the game', () => {
    expect(parseSettings({ logoImage: 'branding/logo.png' }).logoImage).toBe('branding/logo.png');
    expect(parseSettings({ logoImage: 'https://example.com/x.png' }).logoImage).toBeUndefined();
    expect(parseSettings({ logoImage: '../secret.png' }).logoImage).toBeUndefined();
  });
});
