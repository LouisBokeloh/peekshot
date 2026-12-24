import { describe, expect, it } from 'vitest';
import { Life, RESPAWN_MS, SHIELD_MS } from '../src/life';
import { MAX_HP } from '../src/weapons';

describe('life', () => {
  it('counts down from five to one and never shows zero', () => {
    const life = new Life();
    expect(life.hit(MAX_HP, 1000)).toBe('out');
    expect([1000, 1001, 2000, 5001, 5999, 6100].map((t) => life.secondsLeft(t))).toEqual([5, 5, 4, 1, 1, 1]);
    expect(life.waited(1000)).toBe(0);
    expect(life.waited(3500)).toBe(0.5);
  });

  it('ignores hits while out', () => {
    const life = new Life();
    life.hit(MAX_HP, 0);
    expect(life.hit(50, 100)).toBe('ignored');
    expect(life.outs).toBe(1);
  });

  it('comes back once with full health and a short protection', () => {
    const life = new Life();
    life.hit(MAX_HP, 0);
    expect(life.update(RESPAWN_MS - 1)).toBe(false);
    expect(life.update(RESPAWN_MS)).toBe(true);
    expect(life.update(RESPAWN_MS + 1)).toBe(false);
    expect(life.hp).toBe(MAX_HP);
    expect(life.state(RESPAWN_MS + 1)).toBe('shield');
    expect(life.hit(30, RESPAWN_MS + 1)).toBe('ignored');
    expect(life.hit(30, RESPAWN_MS + SHIELD_MS)).toBe('hit');
    expect(life.hp).toBe(MAX_HP - 30);
  });

  it('is not protected at the start', () => {
    expect(new Life().state(0)).toBe('alive');
  });
});
