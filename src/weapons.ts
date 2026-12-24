export interface Weapon {
  id: 'pistol' | 'rifle' | 'sniper';
  name: string;
  body: number;
  head: number;
  magazine: number;
  /** Milliseconds between two shots. */
  delay: number;
  /** Milliseconds to reload. */
  reload: number;
  auto: boolean;
  /** Base frequency of the shot sound. */
  pitch: number;
}

export const MAX_HP = 200;

export const WEAPONS: Weapon[] = [
  { id: 'pistol', name: 'Funke', body: 26, head: 78, magazine: 12, delay: 220, reload: 1200, auto: false, pitch: 420 },
  { id: 'rifle', name: 'Taktgeber', body: 34, head: 90, magazine: 25, delay: 130, reload: 2000, auto: true, pitch: 260 },
  { id: 'sniper', name: 'Fernblick', body: 140, head: 200, magazine: 5, delay: 1200, reload: 2800, auto: false, pitch: 130 },
];
