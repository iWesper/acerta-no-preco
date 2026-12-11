import { describe, expect, it } from 'vitest';
import { PRESETS, resolveRules, showMinutes } from './rules';

describe('resolveRules', () => {
  it('is Clássico when nothing is chosen', () => {
    expect(resolveRules({}, 5)).toEqual(PRESETS.classico);
  });
  it('follows the preset', () => {
    expect(resolveRules({ preset: 'rapido' }, 5)).toEqual({ bidRule: 'under', wheel: false, final: true });
    expect(resolveRules({ preset: 'miudos' }, 5)).toEqual({ bidRule: 'closest', wheel: false, final: false });
  });
  it('a rule set on its own wins over the preset', () => {
    expect(resolveRules({ preset: 'classico', bidRule: 'closest' }, 5)).toEqual({ bidRule: 'closest', wheel: true, final: true });
  });
  it('there is no wheel without a final', () => {
    expect(resolveRules({ final: false }, 5)).toEqual({ bidRule: 'under', wheel: false, final: false });
  });
  it('drops the final when there are too few rounds to fill it', () => {
    expect(resolveRules({ preset: 'rapido' }, 2).final).toBe(false);
    expect(resolveRules({ preset: 'rapido' }, 3).final).toBe(true);
    expect(resolveRules({ preset: 'classico' }, 2).final).toBe(true);
    expect(resolveRules({ preset: 'classico' }, 1)).toEqual({ bidRule: 'under', wheel: false, final: false });
  });
  it('an unknown preset counts as Clássico', () => {
    expect(resolveRules({ preset: 'nope' as never }, 5)).toEqual(PRESETS.classico);
  });
});

describe('showMinutes', () => {
  it('is about 25 minutes for the example Clássico show', () => {
    expect(showMinutes(PRESETS.classico, 4, 3, 'runnerUp')).toBe(25);
  });
  it('grows with the people who spin', () => {
    expect(showMinutes(PRESETS.classico, 4, 3, 'everyone')).toBeGreaterThan(showMinutes(PRESETS.classico, 4, 3, 'runnerUp'));
  });
  it('is shorter without the wheel and the final', () => {
    expect(showMinutes(PRESETS.miudos, 4, 3, 'runnerUp')).toBeLessThan(showMinutes(PRESETS.classico, 4, 3, 'runnerUp'));
  });
  it('rounds to 5 minutes, and never says less than 5', () => {
    expect(showMinutes(PRESETS.miudos, 1, 2, 'runnerUp') % 5).toBe(0);
    expect(showMinutes(PRESETS.miudos, 1, 2, 'runnerUp')).toBeGreaterThanOrEqual(5);
  });
});
