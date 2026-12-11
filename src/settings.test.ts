import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { loadSettings, parseSettings, readSetup, readSetupFile, SETUP_APP, setupFile } from './settings';

const file = (settings: unknown, version = 1, app = SETUP_APP) => JSON.stringify({ app, version, settings });

describe('settings', () => {
  it('config.ts alone when nothing is stored', () => {
    expect(loadSettings(CONFIG, null, ['pt-PT'])).toMatchObject(CONFIG);
  });
  it('a stored setup goes on top of config.ts', () => {
    const s = loadSettings(CONFIG, readSetup(file({ preset: 'miudos', occasion: 'Festa' })), ['pt-PT']);
    expect(s.preset).toBe('miudos');
    expect(s.occasion).toBe('Festa');
    expect(s.contestantsPerRound).toBe(CONFIG.contestantsPerRound);
  });
  it('a stored language wins over the browser', () => {
    expect(loadSettings(CONFIG, readSetup(file({ language: 'pt-BR' })), ['en']).language).toBe('pt-BR');
    expect(parseSettings({ language: 'fr' })).toEqual({});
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

describe('prize photos', () => {
  const withPhoto = (photo: unknown) => parseSettings({ prizes: [{ name: 'Bola', price: 5, model: 'basket', photo }] }).prizes?.[0];
  it('keeps a photo that ships with the game, or an image stored in the browser', () => {
    expect(withPhoto('local/prizes/bola.jpg')?.photo).toBe('local/prizes/bola.jpg');
    expect(withPhoto('data:image/jpeg;base64,/9j/4AAQ')?.photo).toBe('data:image/jpeg;base64,/9j/4AAQ');
  });
  it('drops a photo from the web or of another type, and keeps the prize', () => {
    expect(withPhoto('https://example.com/bola.jpg')).toEqual({ name: 'Bola', price: 5, model: 'basket' });
    expect(withPhoto('data:image/svg+xml;base64,PHN2Zz4=')?.photo).toBeUndefined();
    expect(withPhoto('data:text/html;base64,PGI+')?.photo).toBeUndefined();
  });
});

describe('setup files', () => {
  it('reads back what it writes', () => {
    const read = readSetupFile(setupFile({ preset: 'rapido', occasion: 'Natal' }));
    expect(read).toEqual({ settings: { preset: 'rapido', occasion: 'Natal' } });
  });
  it('says why a file cannot be used', () => {
    expect(readSetupFile('not json')).toEqual({ error: 'notASetup' });
    expect(readSetupFile(JSON.stringify({ app: 'bingo-da-comunidade', version: 1, settings: {} }))).toEqual({ error: 'notASetup' });
    expect(readSetupFile(JSON.stringify({ app: SETUP_APP, version: 99, settings: {} }))).toEqual({ error: 'newer' });
  });
});
