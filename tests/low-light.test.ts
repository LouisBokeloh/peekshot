import { describe, expect, it } from 'vitest';
import { planExposure } from '../src/low-light';

describe('low light', () => {
  it('leaves a bright picture alone', () => {
    expect(planExposure(130, 0.5, false)).toEqual({ mean: 130, dark: false, fresh: 1, gain: 1 });
  });

  it('averages and brightens a dark one', () => {
    const plan = planExposure(40, 0.05, false);
    expect(plan.dark).toBe(true);
    expect(plan.fresh).toBeCloseTo(0.35);
    expect(plan.gain).toBeCloseTo(2.75);
  });

  it('trusts the newest frame while the phone moves', () => {
    expect(planExposure(40, 0.7, true).fresh).toBeCloseTo(0.9);
  });

  it('does not flicker between dark and bright', () => {
    expect(planExposure(97, 0, false).dark).toBe(false);
    expect(planExposure(97, 0, true).dark).toBe(true);
    expect(planExposure(110, 0, true).dark).toBe(false);
  });

  it('limits the gain, a black picture stays black', () => {
    expect(planExposure(0, 0, true).gain).toBe(5);
  });
});
