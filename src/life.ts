import { MAX_HP } from './weapons';

export const RESPAWN_MS = 5000;
/** Nobody can be hit right after coming back, otherwise the shooter just waits next to them. */
export const SHIELD_MS = 2000;

export type State = 'alive' | 'out' | 'shield';
export type HitResult = 'hit' | 'out' | 'ignored';

/** Health of one player, including being out and coming back. Times are passed in, so it is easy to test. */
export class Life {
  hp = MAX_HP;
  outs = 0;
  private backAt = 0;
  private shieldUntil = 0;

  /** In rounds nobody comes back before the next one starts. */
  constructor(readonly returns = true) {}

  revive() { this.hp = MAX_HP; }

  state(now: number): State {
    if (!this.hp) return 'out';
    return now < this.shieldUntil ? 'shield' : 'alive';
  }

  hit(damage: number, now: number): HitResult {
    if (this.state(now) !== 'alive') return 'ignored';
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp) return 'hit';
    this.outs++;
    this.backAt = this.returns ? now + RESPAWN_MS : Infinity;
    return 'out';
  }

  /** Returns true at the moment the player comes back. */
  update(now: number): boolean {
    if (this.hp || now < this.backAt) return false;
    this.hp = MAX_HP;
    this.shieldUntil = now + SHIELD_MS;
    return true;
  }

  /** The number to show: 5, 4, 3, 2, 1. */
  secondsLeft(now: number): number {
    return this.hp ? 0 : Math.max(1, Math.ceil((this.backAt - now) / 1000));
  }

  /** How much of the waiting time is over, 0..1. */
  waited(now: number): number {
    return this.hp ? 1 : Math.min(1, Math.max(0, 1 - (this.backAt - now) / RESPAWN_MS));
  }
}
