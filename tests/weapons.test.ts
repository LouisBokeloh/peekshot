import { describe, expect, it } from 'vitest';
import { DRAW_MS, gunPose } from '../src/gun-pose';
import { hitZone } from '../src/geometry';
import { SIGHTS, looksThroughSight, pellets, spreadOf } from '../src/sights';
import { MAX_HP, WEAPONS, damageOf, weaponById } from '../src/weapons';

const quiet = { shot: Infinity, drawn: Infinity, reload: Infinity, shots: 0 };

describe('sights', () => {
  it('are used by every weapon once zoomed in, but not while reloading', () => {
    for (const w of WEAPONS) {
      const [hip, ...aimed] = SIGHTS[w.id].zooms;
      expect(looksThroughSight(w, hip!, false)).toBe(false);
      expect(aimed.length).toBeGreaterThan(0);
      for (const zoom of aimed) {
        expect(looksThroughSight(w, zoom, false)).toBe(true);
        expect(looksThroughSight(w, zoom, true)).toBe(false);
      }
    }
  });
  it('show the widest view on the shotgun and the closest on the sniper', () => {
    const first = (w: (typeof WEAPONS)[number]) => SIGHTS[w.id].zooms[1]!;
    const sorted = [...WEAPONS].sort((a, b) => first(a) - first(b));
    expect([sorted[0]!.id, sorted.at(-1)!.id]).toEqual(['shotgun', 'sniper']);
  });
  it('spread only the pellets of the shotgun, less when aimed', () => {
    const shotgun = weaponById('shotgun');
    expect(spreadOf(shotgun, true)).toBeLessThan(spreadOf(shotgun, false));
    expect(pellets(spreadOf(weaponById('rifle'), false), 2)).toEqual([]);
    // Someone just beside the middle is missed by a rifle and grazed by the pellets.
    const beside = { box: { x: 0.52, y: 0.2, w: 0.1, h: 0.7 }, score: 1 };
    expect(hitZone(beside, { x: 0.5, y: 0.5 }, 2)).toBeNull();
    expect(pellets(spreadOf(shotgun, false), 2).some((p) => hitZone(beside, p, 2))).toBe(true);
    // The pattern is a circle on the screen, also on a wide one.
    const right = pellets(0.1, 2)[0]!, below = pellets(0.1, 2)[2]!;
    expect((right.x - 0.5) * 2).toBeCloseTo(below.y - 0.5);
  });
});

describe('weapons', () => {
  it('lets the shotgun hurt nearby and hardly far away', () => {
    const shotgun = weaponById('shotgun');
    expect(damageOf(shotgun, 'body', 1)).toBe(150);
    expect(damageOf(shotgun, 'body', 0.2)).toBe(30);
  });

  it('keeps the damage of the rifle at every distance', () => {
    expect([0.1, 0.5, 1].map((size) => damageOf(weaponById('rifle'), 'body', size))).toEqual([34, 34, 34]);
  });

  it('has exactly one free weapon and none that wins with a single body shot', () => {
    expect(WEAPONS.filter((w) => !w.price).map((w) => w.id)).toEqual(['pistol']);
    expect(WEAPONS.every((w) => w.body < MAX_HP)).toBe(true);
  });
});

describe('weapon animation', () => {
  it.each(WEAPONS)('$name rests, moves for a shot and rests again', (weapon) => {
    expect(gunPose(weapon, quiet).busy).toBe(false);
    const shot = gunPose(weapon, { ...quiet, shot: 40, shots: 1 });
    expect(shot.busy && shot.flash && shot.back > 0).toBe(true);
    const after = gunPose(weapon, { ...quiet, shot: 1300, shots: 1 });
    expect([after.busy, after.back, after.slide, after.pump, after.bolt]).toEqual([false, 0, 0, 0, 0]);
  });

  it('ends the reload with the magazine in place', () => {
    const rifle = weaponById('rifle');
    expect(gunPose(rifle, { ...quiet, reload: rifle.reload * 0.35 }).magDrop).toBeGreaterThan(2);
    expect(gunPose(rifle, { ...quiet, reload: rifle.reload * 0.42 }).magShown).toBe(false);
    expect(gunPose(rifle, { ...quiet, reload: rifle.reload * 0.75 }).magDrop).toBe(0);
  });

  it('draws a weapon from below', () => {
    expect(gunPose(weaponById('smg'), { ...quiet, drawn: 0 }).up).toBeLessThan(-1);
    expect(gunPose(weaponById('smg'), { ...quiet, drawn: DRAW_MS }).up).toBeCloseTo(0);
  });
});
