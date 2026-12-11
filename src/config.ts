import type { BidRule, WheelRule } from './game';
import type { Preset } from './rules';

/**
 * The 3D models a prize can stand on the pedestal as. The first four suit
 * most prizes: 'gift' (a wrapped box), 'basket' (a hamper), 'envelope' (a
 * voucher or money) and 'wine' (a bottle). The rest are from the first event.
 */
export type PrizeModel = 'gift' | 'basket' | 'envelope' | 'wine' | 'balloon' | 'stand' | 'platter';

export interface Prize {
  name: string;
  /** Real price in euros. Never shown on screen until the reveal. */
  price: number;
  /** The 3D model on the pedestal, when there is no photo. */
  model: PrizeModel;
  /**
   * Optional photo of the real prize, shown in a frame on the pedestal instead
   * of the model: a file inside public/, e.g. 'local/prizes/bike.jpg'. Keep
   * your own photos in public/local/, which git ignores.
   */
  photo?: string;
}

export interface GameConfig {
  /** First line under the title, e.g. the parish or group. Empty to hide it. */
  edition: string;
  /** Second line under the title, e.g. the event. Empty to hide it. */
  occasion: string;
  /** Big line on the end screen. Empty to hide it. */
  farewell: string;
  /**
   * Optional logo for the title screen: a file inside public/, e.g.
   * 'branding/logo.png'. A logo in public/local/ (see its README) wins over
   * this one. Leave both empty to use the built-in lettering.
   */
  logoImage: string;
  /** Make the logo's white background transparent when it is loaded. */
  logoCutout: boolean;
  /** Show the credit line ("Criado por Luís Costa · RH+ …") on the title and end screens. */
  showCredit: boolean;
  /**
   * The way to play:
   *  - 'classico': closest without going over, the wheel, then the Montra Final
   *  - 'rapido':   no wheel; the two round winners who came closest play the final
   *  - 'miudos':   the closest bid wins even if over; no wheel, no final
   * Leave it out for 'classico'.
   */
  preset?: Preset;
  /** Change one rule of the preset: 'under' (closest without going over) or 'closest'. */
  bidRule?: BidRule;
  /** Change one rule of the preset: spin the wheel for the seats in the final. */
  wheel?: boolean;
  /** Change one rule of the preset: play the last prize as the Montra Final. */
  final?: boolean;
  /** People called from the crowd for each prize before the final. */
  contestantsPerRound: number;
  /**
   * Who spins the wheel after the rounds:
   *  - 'runnerUp': the second-best bidder of each round (nobody can win twice)
   *  - 'losers':   everyone who did not win their round
   *  - 'everyone': all contestants, winners included
   */
  wheelEntrants: WheelRule;
  /**
   * One round per prize, in this order. With a final, the last one is the
   * Montra Final, played by the two finalists.
   */
  prizes: Prize[];
}

// Edit this for your event. To replay the original RH+ Magusto, swap it for
// the preset: `import { MAGUSTO_2026 } from './presets/magusto-2026'` and
// `export const CONFIG = MAGUSTO_2026;`.
export const CONFIG: GameConfig = {
  edition: 'Edição Especial',
  occasion: 'Festa da Comunidade',
  farewell: 'Obrigado e boa festa!',
  logoImage: '',
  logoCutout: true,
  showCredit: true,
  preset: 'classico',
  contestantsPerRound: 3,
  wheelEntrants: 'runnerUp',
  prizes: [
    { name: 'Balão de Natal', price: 12.49, model: 'balloon' },
    { name: 'Suporte para Jogos', price: 24.9, model: 'stand' },
    { name: 'Travessa de Porcelana', price: 8.75, model: 'platter' },
    { name: 'Vinho Tinto Reserva', price: 15.99, model: 'wine' },
  ],
};
