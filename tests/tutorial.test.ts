import { describe, expect, it } from 'vitest';
import { FULL_HP, STEPS, ease, hpAt, lastShot } from '../src/tutorial-steps';
import { MAX_HP, WEAPONS } from '../src/weapons';

const step = (id: string) => STEPS.find((s) => s.id === id)!;

describe('tutorial', () => {
  it('teaches the numbers of the real game', () => {
    const rifle = WEAPONS.find((w) => w.id === 'rifle')!;
    expect(FULL_HP).toBe(MAX_HP);
    for (const shot of STEPS.flatMap((s) => s.shots).filter((s) => s.damage)) {
      expect(shot.damage).toBe(shot.head ? rifle.head : rifle.body);
    }
  });

  it('takes the opponent out at the end of the shooting scene, before it repeats', () => {
    const shoot = step('shoot');
    expect(hpAt(shoot, 0)).toBe(FULL_HP);
    expect(hpAt(shoot, 2)).toBe(166);
    expect(hpAt(shoot, shoot.length)).toBe(0);
  });

  it('shows a shot only for a moment', () => {
    expect(lastShot(step('cover'), 1.45, 0.1)?.damage).toBe(0);
    expect(lastShot(step('cover'), 1.6, 0.1)).toBeUndefined();
  });

  it('eases between 0 and 1', () => {
    expect([ease(0, 1, 2), ease(1.5, 1, 2), ease(3, 1, 2)]).toEqual([0, 0.5, 1]);
  });
});
