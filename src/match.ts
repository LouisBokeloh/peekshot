import { Life, type HitResult } from './life';
import { weaponById, type WeaponId } from './weapons';

/**
 * The rules of a whole game. It knows nothing about cameras or screens and gets every time passed in,
 * so the same code can later run on a server that all phones talk to.
 */
export type ModeId = 'ffa' | 'rounds' | 'teams' | 'ladder';
export type Phase = 'ready' | 'fight' | 'break' | 'over';

export interface Mode {
  id: ModeId;
  name: string;
  text: string;
  /** Rounds without coming back, with money and a shop in between. */
  rounds: boolean;
  readyMs: number;
  fightMs: number;
  /** Outs, won rounds or weapons that decide the game. */
  goal: number;
}

export const LADDER: WeaponId[] = ['smg', 'rifle', 'lmg', 'shotgun', 'revolver', 'sniper', 'pistol'];
export const MODES: Mode[] = [
  { id: 'rounds', name: 'Runden', text: 'Wer raus ist, wartet bis zur nächsten Runde. Mit Geld und Waffenkauf, 5 Siege gewinnen.', rounds: true, readyMs: 20_000, fightMs: 90_000, goal: 5 },
  { id: 'ffa', name: 'Jeder gegen jeden', text: 'Nach 5 Sekunden bist du wieder dabei. Alle Waffen frei, 10 Abschüsse gewinnen.', rounds: false, readyMs: 5_000, fightMs: 300_000, goal: 10 },
  { id: 'teams', name: 'Teams', text: 'Zwei Teams, gespielt in Runden mit Waffenkauf. 5 Siege gewinnen.', rounds: true, readyMs: 20_000, fightMs: 90_000, goal: 5 },
  { id: 'ladder', name: 'Waffenleiter', text: 'Jeder Abschuss bringt die nächste Waffe. Wer mit allen sieben trifft, gewinnt.', rounds: false, readyMs: 5_000, fightMs: 600_000, goal: LADDER.length },
];
export const modeById = (id: ModeId) => MODES.find((m) => m.id === id)!;

export const BREAK_MS = 6_000;
/** Draws and many players could otherwise go on forever. */
export const MAX_ROUNDS = 9;
/** Hits pay the most, so aiming well is worth it even in a lost round. */
export const MONEY = { start: 800, perRound: 800, perDamage: 2, perOut: 300, win: 1000, most: 5000 };

export interface Entry { id: string; name: string; colour: string; team?: 0 | 1 }
export interface Fighter extends Entry {
  life: Life;
  outs: number;
  deaths: number;
  damage: number;
  roundDamage: number;
  wins: number;
  money: number;
  /** What was earned in the round that just ended. */
  earned: number;
  weapon: WeaponId;
  /** Paid in the current shop, so it can still be given back. */
  paid: number;
  step: number;
}
/** Who won a round or the game: the ids, empty for a draw. */
export type MatchEvent =
  | { type: 'ready' | 'fight' }
  | { type: 'back'; id: string }
  | { type: 'round' | 'over'; winners: string[] };

export function whyNotStart(mode: Mode, entries: Entry[]): string | null {
  if (entries.length < 2) return 'Scann mindestens einen Gegner.';
  if (mode.id === 'teams' && new Set(entries.map((e) => e.team ?? 0)).size < 2) return 'Jedes Team braucht jemanden.';
  return null;
}

export class Match {
  readonly fighters: Fighter[];
  phase: Phase = 'ready';
  endsAt: number;
  round = 1;
  winners: string[] = [];
  private events: MatchEvent[] = [];

  constructor(readonly mode: Mode, entries: Entry[], now: number) {
    this.endsAt = now + mode.readyMs;
    this.fighters = entries.map((e) => ({
      ...e, life: new Life(!mode.rounds), outs: 0, deaths: 0, damage: 0, roundDamage: 0, wins: 0,
      money: mode.rounds ? MONEY.start : 0, earned: 0, weapon: mode.id === 'ladder' ? LADDER[0]! : 'pistol', paid: 0, step: 0,
    }));
  }

  fighter(id: string) { return this.fighters.find((f) => f.id === id)!; }
  secondsLeft(now: number) { return Math.max(0, Math.ceil((this.endsAt - now) / 1000)); }

  /** Moves the clock on and tells what happened since the last call. */
  update(now: number): MatchEvent[] {
    if (this.phase === 'fight') {
      for (const f of this.fighters) if (f.life.update(now)) this.events.push({ type: 'back', id: f.id });
    }
    while (this.phase !== 'over' && now >= this.endsAt) {
      if (this.phase === 'ready') this.enter('fight', this.endsAt + this.mode.fightMs);
      else if (this.phase === 'break') this.nextRound();
      else if (this.mode.rounds) this.endRound(this.endsAt, this.leaders());
      else this.finish(this.best());
    }
    return this.events.splice(0);
  }

  /** Everybody is done shopping: only a short countdown is left. */
  hurry(now: number) {
    if (this.phase === 'ready') this.endsAt = Math.min(this.endsAt, now + 3000);
  }

  mayUse(id: string, weapon: WeaponId): boolean {
    const f = this.fighter(id);
    if (this.mode.id === 'ladder') return weapon === f.weapon;
    return !this.mode.rounds || weapon === 'pistol' || weapon === f.weapon;
  }

  /** What a weapon would leave in the purse, counting back what was bought just now. */
  affords(id: string, weapon: WeaponId): boolean {
    const f = this.fighter(id);
    return f.money + f.paid >= weaponById(weapon).price;
  }

  /** Buys a weapon. Taking another one in the same shop gives the money for the first one back. */
  buy(id: string, weapon: WeaponId): boolean {
    const f = this.fighter(id);
    if (!this.mode.rounds || this.phase !== 'ready' || weapon === f.weapon || !this.affords(id, weapon)) return false;
    const { price } = weaponById(weapon);
    f.money += f.paid - price;
    f.paid = price;
    f.weapon = weapon;
    return true;
  }

  hit(shooterId: string, targetId: string, damage: number, now: number): HitResult {
    const shooter = this.fighter(shooterId), target = this.fighter(targetId);
    if (this.phase !== 'fight' || shooter === target || shooter.life.state(now) === 'out' || this.sameTeam(shooter, target)) return 'ignored';
    const before = target.life.hp, result = target.life.hit(damage, now);
    if (result === 'ignored') return result;
    // Only health that was really there counts, not the size of the last shot.
    const dealt = before - target.life.hp;
    shooter.damage += dealt;
    shooter.roundDamage += dealt;
    this.pay(shooter, dealt * MONEY.perDamage);
    if (result === 'hit') return result;

    shooter.outs++;
    target.deaths++;
    this.pay(shooter, MONEY.perOut);
    if (this.mode.id === 'ladder') {
      shooter.step++;
      shooter.weapon = LADDER[Math.min(shooter.step, LADDER.length - 1)]!;
      if (shooter.step >= this.mode.goal) this.finish([shooter.id]);
    } else if (this.mode.id === 'ffa') {
      if (shooter.outs >= this.mode.goal) this.finish([shooter.id]);
    } else {
      const alive = this.alive(now);
      const left = this.mode.id === 'teams' ? new Set(alive.map((f) => f.team ?? 0)).size : alive.length;
      if (left <= 1) this.endRound(now, this.mode.id === 'teams' ? this.team(shooter.team ?? 0) : alive.map((f) => f.id));
    }
    return result;
  }

  /** Best first. */
  ranking(): Fighter[] {
    const score = (f: Fighter) => (this.mode.rounds ? f.wins : this.mode.id === 'ladder' ? f.step : f.outs);
    return [...this.fighters].sort((a, b) => score(b) - score(a) || b.damage - a.damage);
  }

  teamWins(team: 0 | 1): number { return this.fighters.find((f) => (f.team ?? 0) === team)?.wins ?? 0; }

  private sameTeam(a: Fighter, b: Fighter) { return this.mode.id === 'teams' && (a.team ?? 0) === (b.team ?? 0); }
  private team(team: 0 | 1) { return this.fighters.filter((f) => (f.team ?? 0) === team).map((f) => f.id); }
  private alive(now: number) { return this.fighters.filter((f) => f.life.state(now) !== 'out'); }

  private pay(f: Fighter, amount: number) {
    if (!this.mode.rounds) return;
    const paid = Math.min(amount, MONEY.most - f.money);
    f.money += paid;
    f.earned += paid;
  }

  private enter(phase: Phase, endsAt: number) {
    this.phase = phase;
    this.endsAt = endsAt;
    if (phase === 'ready' || phase === 'fight') this.events.push({ type: phase });
  }

  /** Who is ahead when the time of a round is up: more people, then more health. Alone, it is the damage done, so hiding does not pay. */
  private leaders(): string[] {
    if (this.mode.id === 'teams') {
      const standing = ([0, 1] as const).map((team) => {
        const alive = this.fighters.filter((f) => (f.team ?? 0) === team && f.life.hp);
        return alive.length * 100_000 + alive.reduce((sum, f) => sum + f.life.hp, 0);
      }) as [number, number];
      return standing[0] === standing[1] ? [] : this.team(standing[0] > standing[1] ? 0 : 1);
    }
    const most = Math.max(...this.fighters.map((f) => f.roundDamage)), first = this.fighters.filter((f) => f.roundDamage === most);
    return most && first.length === 1 ? [first[0]!.id] : [];
  }

  private endRound(now: number, winners: string[]) {
    for (const f of this.fighters) {
      if (winners.includes(f.id)) { f.wins++; this.pay(f, MONEY.win); }
      this.pay(f, MONEY.perRound);
      // Whoever was taken out loses the weapon, whoever stands keeps it.
      if (!f.life.hp) f.weapon = 'pistol';
    }
    this.winners = winners;
    if (this.round >= MAX_ROUNDS || this.fighters.some((f) => f.wins >= this.mode.goal)) { this.finish(this.best()); return; }
    this.enter('break', now + BREAK_MS);
    this.events.push({ type: 'round', winners });
  }

  private nextRound() {
    this.round++;
    for (const f of this.fighters) {
      f.life.revive();
      f.roundDamage = f.earned = f.paid = 0;
    }
    this.enter('ready', this.endsAt + this.mode.readyMs);
  }

  private best(): string[] {
    if (this.mode.id === 'teams') {
      const [a, b] = [this.teamWins(0), this.teamWins(1)];
      return a === b ? [] : this.team(a > b ? 0 : 1);
    }
    const [first, second] = this.ranking();
    const score = (f: Fighter) => [f.wins, f.step, this.mode.rounds ? 0 : f.outs, f.damage].join();
    return second && score(first!) === score(second) ? [] : [first!.id];
  }

  private finish(winners: string[]) {
    this.winners = winners;
    this.phase = 'over';
    this.events.push({ type: 'over', winners });
  }
}
