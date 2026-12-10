import type { GameConfig } from '../config';

/**
 * The game as it was first played: the RH+ Magusto at Capela de São José,
 * November 2026. Kept as a real-world example of a full event.
 */
export const MAGUSTO_2026: GameConfig = {
  edition: 'Edição Capela de S. José',
  occasion: 'Magusto 2026',
  farewell: 'Obrigado e bom Magusto!',
  logoImage: '',
  logoCutout: true,
  showCredit: true,
  contestantsPerRound: 3,
  wheelEntrants: 'runnerUp',
  prizes: [
    { name: 'Balão do Pai Natal', price: 5.79, model: 'balloon' },
    { name: 'Suporte Gaming RGB', price: 4.98, model: 'stand' },
    { name: 'Travessa de Porcelana', price: 6.0, model: 'platter' },
    { name: 'Vinho do Douro Reserva', price: 9.99, model: 'wine' },
  ],
};
