import { describe, expect, it } from 'vitest';
import { RESPAWN_MS, SHIELD_MS } from '../src/life';
import { BREAK_MS, LADDER, MAX_ROUNDS, MONEY, Match, modeById, whyNotStart, type Entry, type ModeId } from '../src/match';
import { MAX_HP } from '../src/weapons';

const people: Entry[] = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, name: id, colour: '#fff', team: (i % 2) as 0 | 1 }));
/** A match that has just started fighting, and the time of that. */
function fighting(mode: ModeId, count = 2) {
  const match = new Match(modeById(mode), people.slice(0, count), 0), now = match.mode.readyMs;
  match.update(now);
  return { match, now };
}
const out = (match: Match, by: string, target: string, now: number) => match.hit(by, target, MAX_HP, now);

describe('starting', () => {
  it('needs an opponent, and somebody in both teams', () => {
    expect(whyNotStart(modeById('ffa'), people.slice(0, 1))).toBeTruthy();
    expect(whyNotStart(modeById('ffa'), people.slice(0, 2))).toBeNull();
    expect(whyNotStart(modeById('teams'), [people[0]!, people[2]!])).toBeTruthy();
    expect(whyNotStart(modeById('teams'), people)).toBeNull();
  });
  it('counts no hits before the fight', () => {
    const match = new Match(modeById('rounds'), people, 0);
    expect(match.hit('a', 'b', 50, 100)).toBe('ignored');
    match.hurry(1000);
    expect(match.secondsLeft(1000)).toBe(3);
    expect(match.update(4000)).toEqual([{ type: 'fight' }]);
  });
});

describe('free for all', () => {
  it('brings people back and ends with enough outs', () => {
    const { match, now } = fighting('ffa');
    let t = now;
    for (let i = 1; i <= match.mode.goal; i++) {
      expect(out(match, 'a', 'b', t)).toBe('out');
      const events = match.update((t += RESPAWN_MS));
      if (i < match.mode.goal) expect(events).toEqual([{ type: 'back', id: 'b' }]);
      else expect(events).toEqual([{ type: 'over', winners: ['a'] }]);
      t += SHIELD_MS;
    }
    expect(match.fighter('b').deaths).toBe(match.mode.goal);
  });
  it('goes to the most outs when the time is up, and is a draw without any', () => {
    const one = fighting('ffa'), none = fighting('ffa');
    out(one.match, 'b', 'a', one.now);
    expect(one.match.update(one.match.endsAt).at(-1)).toEqual({ type: 'over', winners: ['b'] });
    expect(none.match.update(none.match.endsAt)).toEqual([{ type: 'over', winners: [] }]);
  });
});

describe('rounds', () => {
  it('end with the last one standing, who keeps the weapon', () => {
    const match = new Match(modeById('rounds'), people.slice(0, 3), 0);
    match.fighter('a').money = match.fighter('b').money = 3000;
    match.buy('a', 'rifle');
    match.buy('b', 'smg');
    match.update(match.endsAt);
    const now = match.mode.readyMs;
    out(match, 'a', 'b', now);
    expect(match.phase).toBe('fight');
    expect(match.hit('b', 'a', 50, now)).toBe('ignored');
    out(match, 'a', 'c', now);
    expect(match.update(now)).toEqual([{ type: 'round', winners: ['a'] }]);
    expect([match.fighter('a').weapon, match.fighter('b').weapon]).toEqual(['rifle', 'pistol']);
    expect(match.update(now + BREAK_MS)).toEqual([{ type: 'ready' }]);
    expect(match.fighters.map((f) => f.life.hp)).toEqual([MAX_HP, MAX_HP, MAX_HP]);
    expect(match.round).toBe(2);
  });
  it('go to the most damage when the time is up', () => {
    const { match, now } = fighting('rounds');
    match.hit('b', 'a', 60, now);
    expect(match.update(match.endsAt)).toEqual([{ type: 'round', winners: ['b'] }]);
  });
  it('are won with five wins', () => {
    const { match } = fighting('rounds');
    for (let i = 0; i < 5; i++) {
      out(match, 'a', 'b', match.endsAt - 1000);
      if (i < 4) { match.update(match.endsAt); match.update(match.endsAt); }
    }
    expect(match.phase).toBe('over');
    expect(match.winners).toEqual(['a']);
  });
  it('stop at some point even if nobody ever hits', () => {
    const { match } = fighting('rounds');
    match.update(1e9);
    expect([match.phase, match.round, match.winners.length]).toEqual(['over', MAX_ROUNDS, 0]);
  });
});

describe('money', () => {
  it('comes mostly from hits and never pays for more health than was there', () => {
    const { match, now } = fighting('rounds');
    match.hit('a', 'b', 150, now);
    expect(match.fighter('a').money).toBe(MONEY.start + 150 * MONEY.perDamage);
    match.hit('a', 'b', 150, now);
    expect(match.fighter('a').money).toBe(MONEY.start + 200 * MONEY.perDamage + MONEY.perOut + MONEY.win + MONEY.perRound);
    expect(match.fighter('b').money).toBe(MONEY.start + MONEY.perRound);
  });
  it('has a limit', () => {
    const { match, now } = fighting('rounds');
    match.fighter('a').money = MONEY.most - 10;
    out(match, 'a', 'b', now);
    expect(match.fighter('a').money).toBe(MONEY.most);
  });
  it('is given back when another weapon is taken in the same shop', () => {
    const match = new Match(modeById('rounds'), people.slice(0, 2), 0), a = match.fighter('a');
    a.money = 1500;
    expect(match.buy('a', 'rifle')).toBe(false);
    expect(match.buy('a', 'smg')).toBe(true);
    expect(a.money).toBe(300);
    expect(match.buy('a', 'shotgun')).toBe(true);
    expect(a.money).toBe(0);
    expect(match.buy('a', 'pistol')).toBe(true);
    expect(a.money).toBe(1500);
  });
  it('cannot be spent during the fight', () => {
    const { match } = fighting('rounds');
    match.fighter('a').money = 5000;
    expect(match.buy('a', 'rifle')).toBe(false);
    expect([match.mayUse('a', 'pistol'), match.mayUse('a', 'rifle')]).toEqual([true, false]);
  });
});

describe('teams', () => {
  it('cannot hurt their own and win together', () => {
    const { match, now } = fighting('teams', 4);
    expect(match.hit('a', 'c', 50, now)).toBe('ignored');
    out(match, 'a', 'b', now);
    out(match, 'c', 'd', now);
    expect(match.update(now)).toEqual([{ type: 'round', winners: ['a', 'c'] }]);
    expect([match.teamWins(0), match.teamWins(1)]).toEqual([1, 0]);
  });
  it('win on time with more people standing', () => {
    const { match, now } = fighting('teams', 4);
    match.hit('a', 'b', 150, now);
    out(match, 'd', 'a', now);
    expect(match.update(match.endsAt)).toEqual([{ type: 'round', winners: ['b', 'd'] }]);
  });
});

describe('weapon ladder', () => {
  it('gives the next weapon with every out and is won with the last', () => {
    const { match, now } = fighting('ladder');
    let t = now;
    for (const weapon of LADDER) {
      expect(match.fighter('a').weapon).toBe(weapon);
      expect(match.mayUse('a', weapon)).toBe(true);
      out(match, 'a', 'b', t);
      t += RESPAWN_MS;
      match.update(t);
      t += SHIELD_MS;
    }
    expect(match.winners).toEqual(['a']);
    expect(match.fighter('a').money).toBe(0);
  });
});
