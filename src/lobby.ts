import { $, el } from './dom';
import { MODES, modeById, whyNotStart, type Entry, type Mode, type ModeId } from './match';

export const TEAMS = [{ name: 'Team Blau', colour: '#6fc3ff' }, { name: 'Team Rot', colour: '#ff7a90' }] as const;
const NAME = 'peekshot.name', MODE = 'peekshot.mode';
const ICONS: Record<ModeId, string> = {
  rounds: '<path d="M12 4a8 8 0 1 0 8 8"/><path d="M12 8v4l3 2M20 4v5h-5"/>',
  ffa: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  teams: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.500 19c0-3.500 2.200-5.500 5.500-5.500 1.600 0 3 .5 4 1.500 1-1 2.400-1.500 4-1.500 3.300 0 5.500 2 5.500 5.500"/>',
  ladder: '<path d="M7 3v18M17 3v18M7 7h10M7 12h10M7 17h10"/>',
};

const stored = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const store = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* private window */ } };

export interface LobbyActions { scan(): void; remove(id: string): void; practise(): void; start(mode: Mode, entries: Entry[]): void }

/** The screen before a game: who plays, under which name, and in which mode. */
export class Lobby {
  private mode: Mode;
  readonly me: Entry = { id: 'me', name: stored(NAME) ?? '', colour: '#c8ff4d', team: 0 };

  constructor(private readonly others: () => Entry[], private readonly actions: LobbyActions) {
    const last = stored(MODE);
    this.mode = MODES.find((m) => m.id === last) ?? modeById('rounds');
    $('lobby-scan').addEventListener('click', () => actions.scan());
    $('lobby-practise').addEventListener('click', () => actions.practise());
    $('lobby-start').addEventListener('click', () => {
      const entries = this.entries();
      if (whyNotStart(this.mode, entries)) return;
      (document.activeElement as HTMLElement | null)?.blur();
      actions.start(this.mode, entries);
    });
  }

  /** Everybody as they go into the game. Empty names get a readable one, teams give the colour. */
  entries(): Entry[] {
    return [this.me, ...this.others()].map((e, i) => ({
      ...e, name: e.name.trim() || (i ? `Spieler ${i}` : 'Du'), colour: this.mode.id === 'teams' ? TEAMS[e.team ?? 0].colour : e.colour,
    }));
  }

  draw() {
    $('lobby-people').replaceChildren(...[this.me, ...this.others()].map((e, i) => this.person(e, i)));
    $('lobby-modes').replaceChildren(...MODES.map((mode) => {
      const card = el('button', 'mode');
      card.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[mode.id]}</svg>`;
      card.append(el('strong', '', mode.name), el('span', '', mode.text));
      card.setAttribute('aria-pressed', String(mode === this.mode));
      card.addEventListener('click', () => { this.mode = mode; store(MODE, mode.id); this.draw(); });
      return card;
    }));
    $('lobby-scan').hidden = this.others().length >= 5;
    const why = whyNotStart(this.mode, this.entries());
    $<HTMLButtonElement>('lobby-start').disabled = !!why;
    $('lobby-why').textContent = why ?? 'Gegner können noch nicht zurückschießen, das kommt mit dem Verbinden der Handys.';
  }

  private person(entry: Entry, index: number) {
    const row = el('div', 'person'), input = el('input');
    const colour = this.mode.id === 'teams' ? TEAMS[entry.team ?? 0].colour : entry.colour;
    row.style.setProperty('--c', colour);
    input.value = entry.name;
    input.maxLength = 14;
    input.placeholder = index ? `Spieler ${index}` : 'Dein Name';
    input.setAttribute('aria-label', index ? `Name von Spieler ${index}` : 'Dein Name');
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.enterKeyHint = 'done';
    input.addEventListener('input', () => { entry.name = input.value; if (!index) store(NAME, input.value); });
    input.addEventListener('keydown', (event) => { if (event.key === 'Enter') input.blur(); });
    row.append(el('i'), input);
    if (this.mode.id === 'teams') {
      const team = el('button', 'team', TEAMS[entry.team ?? 0].name.replace('Team ', ''));
      team.setAttribute('aria-label', `${TEAMS[entry.team ?? 0].name}, tippen zum Wechseln`);
      team.addEventListener('click', () => { entry.team = entry.team ? 0 : 1; this.draw(); });
      row.append(team);
    }
    if (index) {
      const remove = el('button', 'remove');
      remove.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>';
      remove.setAttribute('aria-label', `${entry.name || `Spieler ${index}`} entfernen`);
      remove.addEventListener('click', () => this.actions.remove(entry.id));
      row.append(remove);
    } else row.append(el('small', '', 'Du'));
    return row;
  }
}
