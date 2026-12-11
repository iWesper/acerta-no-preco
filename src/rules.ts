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
