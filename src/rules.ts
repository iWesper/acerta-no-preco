import type { BidRule } from './game';

/** The ways to play. Each one is a set of rules; any rule can still be changed on its own. */
export type Preset = 'classico' | 'rapido' | 'miudos';

export interface Rules {
  bidRule: BidRule;
  /** After the rounds, contestants spin the wheel for the two seats in the final. */
  wheel: boolean;
  /** The last prize is the Montra Final, played by two finalists. */
  final: boolean;
}

export const PRESETS: Record<Preset, Rules> = {
  /** The full show: closest without going over, the wheel, and the Montra Final. */
  classico: { bidRule: 'under', wheel: true, final: true },
  /** No wheel: the two round winners who came closest to their price play the final. */
  rapido: { bidRule: 'under', wheel: false, final: true },
  /** For younger players: the closest bid wins even if over, and every prize is a normal round. */
  miudos: { bidRule: 'closest', wheel: false, final: false },
};

export const PRESET_IDS = Object.keys(PRESETS) as Preset[];

export interface RuleChoices extends Partial<Rules> {
  preset?: Preset;
}

/** Plays a final needs: two normal rounds without the wheel, one with it. */
const minRounds = (wheel: boolean) => (wheel ? 1 : 2);

/**
 * The rules a game is played with: the preset (Clássico when there is none),
 * then any rule set on its own. The wheel only exists to pick finalists, so it
 * goes with the final; and a final needs enough rounds before it to fill it.
 */
export function resolveRules(choices: RuleChoices, prizeCount: number): Rules {
  const base = PRESETS[choices.preset ?? 'classico'] ?? PRESETS.classico;
  const rules: Rules = {
    bidRule: choices.bidRule ?? base.bidRule,
    wheel: choices.wheel ?? base.wheel,
    final: choices.final ?? base.final,
  };
  if (!rules.final) rules.wheel = false;
  if (rules.final && prizeCount - 1 < minRounds(rules.wheel)) rules.final = rules.wheel = false;
  return rules;
}

/** Who spins the wheel, from config.ts: see `wheelEntrants`. */
type Entrants = 'runnerUp' | 'losers' | 'everyone';

/**
 * Roughly how long a show lasts, in minutes rounded to 5, for the setup to
 * show. A normal round (calling people up, the prize, the bids, the reveal)
 * takes about three minutes plus half a minute per contestant; each spin at the
 * wheel about a minute; the final about four; the welcome and the winners three.
 */
export function showMinutes(rules: Rules, prizeCount: number, perRound: number, entrants: Entrants): number {
  const normal = prizeCount - (rules.final ? 1 : 0);
  const spinners = { runnerUp: normal, losers: normal * (perRound - 1), everyone: normal * perRound }[entrants];
  const minutes =
    3 + normal * (3 + 0.5 * perRound) + (rules.wheel ? 1 + spinners : 0) + (rules.final ? 4 : 0);
  return Math.max(5, Math.round(minutes / 5) * 5);
}
