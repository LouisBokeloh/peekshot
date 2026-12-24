export type WeaponId = 'pistol' | 'revolver' | 'smg' | 'shotgun' | 'rifle' | 'lmg' | 'sniper';

export interface Weapon {
  id: WeaponId;
  name: string;
  /** What it is good for, in a few words. */
  role: string;
  price: number;
  body: number;
  head: number;
  /** Share of the damage that is left far away. 1 means the distance does not matter. */
  far: number;
  magazine: number;
  /** Milliseconds between two shots. */
  delay: number;
  /** Milliseconds to reload. */
  reload: number;
  auto: boolean;
  /** Strength of the recoil in the animation. */
  kick: number;
  /** Base frequency of the shot sound. */
  pitch: number;
}

export const MAX_HP = 200;

export const WEAPONS: Weapon[] = [
  { id: 'pistol', name: 'Funke', role: 'Immer dabei', price: 0, body: 26, head: 78, far: 1, magazine: 12, delay: 220, reload: 1300, auto: false, kick: 0.7, pitch: 420 },
  { id: 'revolver', name: 'Donner', role: 'Wenige, harte Schüsse', price: 800, body: 55, head: 150, far: 1, magazine: 6, delay: 460, reload: 1900, auto: false, kick: 1.5, pitch: 210 },
  { id: 'smg', name: 'Wespe', role: 'Schnell und nah', price: 1200, body: 20, head: 48, far: 0.6, magazine: 30, delay: 80, reload: 1600, auto: true, kick: 0.45, pitch: 520 },
  { id: 'shotgun', name: 'Wucht', role: 'Verheerend aus der Nähe', price: 1500, body: 150, head: 190, far: 0.2, magazine: 5, delay: 900, reload: 2400, auto: false, kick: 1.9, pitch: 110 },
  { id: 'rifle', name: 'Taktgeber', role: 'Kann alles', price: 2600, body: 34, head: 90, far: 1, magazine: 25, delay: 130, reload: 2000, auto: true, kick: 0.75, pitch: 260 },
  { id: 'lmg', name: 'Walze', role: 'Dauerfeuer', price: 3000, body: 32, head: 80, far: 0.9, magazine: 60, delay: 105, reload: 3600, auto: true, kick: 0.85, pitch: 190 },
  { id: 'sniper', name: 'Fernblick', role: 'Ein Schuss, weit weg', price: 3800, body: 140, head: 200, far: 1, magazine: 5, delay: 1200, reload: 2800, auto: false, kick: 2, pitch: 130 },
];

export const weaponById = (id: WeaponId) => WEAPONS.find((w) => w.id === id)!;

/** `size` is the height of the person in the picture without zoom, 1 fills the view. That stands in for the distance. */
export function damageOf(weapon: Weapon, zone: 'head' | 'body', size: number): number {
  const near = Math.min(1, Math.max(0, (size - 0.35) / 0.55));
  return Math.round(weapon[zone] * (weapon.far + (1 - weapon.far) * near));
}
