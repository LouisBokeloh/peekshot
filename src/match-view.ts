import { $, el } from './dom';
import { TEAMS } from './lobby';
import { LADDER, type Match } from './match';
import { sound } from './sound';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const amount = (value: number) => value.toLocaleString('de-DE');

/** The score at the top, the countdown before a fight and the table after it. */
export class MatchView {
  private last = '';
  private second = -1;

  /** Call this for every frame. It only touches the page when something changed. */
  update(match: Match, now: number, shopOpen: boolean) {
    const me = match.fighter('me'), left = match.secondsLeft(now), { mode, phase } = match;
    const best = Math.max(0, ...match.fighters.filter((f) => f.id !== 'me').map((f) => (mode.rounds ? f.wins : mode.id === 'ladder' ? f.step : f.outs)));
    const mine = mode.rounds ? me.wins : mode.id === 'ladder' ? me.step : me.outs;
    const score = mode.id === 'teams' ? `${match.teamWins(0)} : ${match.teamWins(1)}` : `${mine} : ${best}`;
    const state = [phase, left, score, me.money, me.step, match.round, shopOpen].join();
    if (state === this.last) return;
    this.last = state;

    $('match-time').textContent = clock(left);
    $('match-time').classList.toggle('hurry', phase === 'fight' && left <= 10);
    $('match-score').textContent = score;
    $('match-label').textContent = mode.rounds ? `Runde ${match.round}` : mode.id === 'ladder' ? `Waffe ${Math.min(me.step + 1, LADDER.length)} von ${LADDER.length}` : `bis ${mode.goal}`;
    $('match-money').hidden = !mode.rounds;
    $('match-money').textContent = amount(me.money);
    $('shop-money').textContent = amount(me.money);
    $('shop-time').textContent = clock(left);

    $('countdown').hidden = phase !== 'ready' || shopOpen;
    if (phase === 'ready' && !shopOpen) {
      $('countdown-label').textContent = mode.rounds ? `Runde ${match.round}` : mode.name;
      $('countdown-number').textContent = String(left);
    }
    if (left !== this.second) {
      this.second = left;
      if (phase === 'ready' && left > 0 && left <= 3) sound.tick(true);
      if (phase === 'fight' && left > 0 && left <= 5) sound.tick(false);
    }
  }

  /** After a round this is a short look at the table, after the game it stays until somebody decides. */
  showResult(match: Match) {
    const over = match.phase === 'over', { winners, mode } = match, won = winners.includes('me');
    const team = mode.id === 'teams' && winners.length ? TEAMS[match.fighter(winners[0]!).team ?? 0] : null;
    const name = team?.name ?? (winners[0] && match.fighter(winners[0]).name);
    $('result-eyebrow').textContent = over ? mode.name : `Runde ${match.round}`;
    $('result-title').textContent = !winners.length ? 'Unentschieden' : won ? (over ? 'Du hast gewonnen!' : 'Runde gewonnen!') : `${name} gewinnt`;
    if (won && team) $('result-title').textContent = over ? 'Euer Team gewinnt!' : 'Runde gewonnen!';
    $('result').dataset.end = !winners.length ? 'draw' : won ? 'won' : 'lost';
    $('result-buttons').hidden = !over;
    $('result-next').hidden = over;
    $('result-next').textContent = mode.rounds ? `Du hast ${amount(match.fighter('me').earned)} verdient. Gleich geht es weiter.` : '';

    const first = mode.rounds ? 'Siege' : mode.id === 'ladder' ? 'Waffen' : null;
    const head = el('tr');
    head.append(...['', 'Name', ...(first ? [first] : []), 'Abschüsse', 'Raus', 'Schaden'].map((text) => el('th', '', text)));
    const rows = match.ranking().map((f, i) => {
      const row = el('tr', f.id === 'me' ? 'me' : ''), who = el('td', 'who');
      row.style.setProperty('--c', f.colour);
      row.style.setProperty('--i', String(i));
      who.append(el('i'), document.createTextNode(f.name));
      const values = [...(first ? [mode.rounds ? f.wins : f.step] : []), f.outs, f.deaths, amount(f.damage)];
      row.append(el('td', 'place', String(i + 1)), who, ...values.map((v) => el('td', '', String(v))));
      return row;
    });
    $('result-table').replaceChildren(head, ...rows);
    $('result').hidden = false;
    if (won) sound.back(); else if (over) sound.died();
  }

  hide() {
    this.last = '';
    $('result').hidden = $('countdown').hidden = true;
  }
}
