import type { Weapon } from './weapons';
import { ease } from './tutorial-steps';

export const DRAW_MS = 320;

export interface GunTimes {
  /** Milliseconds since each of these began, Infinity if it did not happen. */
  shot: number;
  drawn: number;
  reload: number;
  shots: number;
}

export interface GunPose {
  side: number; back: number; up: number; pitch: number; roll: number;
  slide: number; pump: number; bolt: number; boltTurn: number;
  magDrop: number; magShown: boolean;
  cylinderTurn: number; cylinderOut: number;
  flash: boolean;
  /** False when nothing moves, then the picture does not have to be drawn again. */
  busy: boolean;
}

const there = (t: number, from: number, top: number, to: number) => ease(t, from, top) - ease(t, top, to);

/** Where every part of a weapon is at a moment. Pure maths, so it can be tested without a screen. */
export function gunPose(weapon: Weapon, times: GunTimes): GunPose {
  const settle = Math.max(170, Math.min(420, weapon.delay * 0.95));
  const e = times.shot / settle;
  // Snaps back at once and returns softly, with a tiny swing past the rest position.
  const kick = e >= 1 ? 0 : e < 0.16 ? e / 0.16 : Math.cos(((e - 0.16) / 0.84) * Math.PI * 0.62) * (1 - (e - 0.16) / 0.84);
  const cycle = Math.min(1, times.shot / weapon.delay);
  const r = Math.min(1, times.reload / weapon.reload);
  const reloading = r < 1;
  const held = reloading ? ease(r, 0, 0.14) - ease(r, 0.86, 1) : 0;
  const rack = reloading ? there(r, 0.76, 0.82, 0.88) : 0;
  const drawn = 1 - ease(times.drawn, 0, DRAW_MS);
  const isPump = weapon.id === 'shotgun', isBolt = weapon.id === 'sniper', isRevolver = weapon.id === 'revolver';
  const pump = isPump ? there(cycle, 0.34, 0.5, 0.7) + (reloading ? there(r, 0.74, 0.82, 0.9) : 0) : 0;
  const bolt = isBolt ? there(cycle, 0.32, 0.52, 0.74) + rack : isRevolver ? there(cycle, 0, 0.1, 0.5) : 0;
  const handling = isPump ? pump * 0.1 : isBolt ? bolt * 0.14 : 0;

  return {
    // Reloading happens closer to the middle, where the hands can be seen working.
    side: held * -0.55,
    back: kick * weapon.kick * 0.42,
    up: kick * weapon.kick * 0.05 + held * 0.85 - drawn * 1.7 - handling * 0.6,
    pitch: kick * weapon.kick * 0.13 + held * 0.16 - drawn * 0.7 + rack * 0.08,
    roll: held * -0.62 + handling + rack * 0.1,
    slide: Math.max(0, kick) * 0.5 + rack * 0.5,
    pump,
    bolt,
    boltTurn: isBolt ? there(cycle, 0.24, 0.52, 0.82) : 0,
    // The old magazine falls out, a new one comes up from below.
    magDrop: reloading ? (r < 0.4 ? ease(r, 0.14, 0.38) ** 2 * 3.6 : (1 - ease(r, 0.46, 0.68)) * 2.6) : 0,
    magShown: !isPump && (!reloading || r < 0.38 || r > 0.46),
    cylinderTurn: isRevolver ? (times.shots - 1 + ease(cycle, 0.1, 0.6)) * (Math.PI / 3) + (reloading ? ease(r, 0.3, 0.6) * Math.PI * 4 : 0) : 0,
    cylinderOut: isRevolver && reloading ? ease(r, 0.12, 0.26) - ease(r, 0.66, 0.78) : 0,
    flash: times.shot < 55,
    busy: e < 1 || cycle < 1 || reloading || times.drawn < DRAW_MS,
  };
}
