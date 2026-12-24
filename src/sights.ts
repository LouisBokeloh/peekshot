import type { Weapon, WeaponId } from './weapons';

export interface Sight {
  /** The steps of the zoom button. From the second one on the player looks through the sight. */
  zooms: number[];
  /** Milliseconds until the sight is at the eye. */
  raise: number;
  /** How far the sight jumps with a shot, in percent of its size. */
  jump: number;
  /** Darkness around the sight, 0 to 1. */
  shade: number;
  /** Radius of the shot pattern as a share of the screen height, from the hip and aimed. */
  spread: [number, number];
  /** Drawn around 0/0, where the shot goes. 200 units are the height of the screen. */
  art: string;
}

const DARK = '#141926', MID = '#2b3449', EDGE = '#4d5b79', LIME = '#c8ff4d', ROSE = '#ff4d6d';
/** The back of the weapon below the sight. It goes on below the screen, so its end stays hidden when it jumps. */
const back = (top: number, half: number, wide: number) =>
  `<path d="M${-half} ${top}H${half}L${wide} 104V160H${-wide}V104Z" fill="${MID}" stroke="${EDGE}" stroke-width="1"/><path d="M${-half * 0.55} ${top + 5}H${half * 0.55}L${wide * 0.5} 104V160H${-wide * 0.5}V104Z" fill="${DARK}"/>`;

export const SIGHTS: Record<WeaponId, Sight> = {
  // Three dots in a row, quick to raise.
  pistol: {
    zooms: [1, 1.3], raise: 90, jump: 5, shade: 0.12, spread: [0, 0],
    art: `${back(30, 27, 34)}
      <path d="M-4 3h8v34h-8z" fill="${DARK}" stroke="${EDGE}" stroke-width=".6"/><circle cy="8" r="2.2" fill="${LIME}"/>
      <path d="M-27 6h18v14h18V6h18v28h-54z" fill="${DARK}" stroke="${EDGE}" stroke-width=".8"/>
      <circle cx="-18" cy="13" r="2.6" fill="${LIME}"/><circle cx="18" cy="13" r="2.6" fill="${LIME}"/>`,
  },
  // A tall blade in a narrow notch, with the hammer behind it.
  revolver: {
    zooms: [1, 1.6], raise: 150, jump: 13, shade: 0.2, spread: [0, 0],
    art: `<ellipse cy="66" rx="42" ry="34" fill="${MID}" stroke="${EDGE}"/><path d="M-30 50l6 5M30 50l-6 5M-40 70h8M40 70h-8" stroke="${DARK}" stroke-width="4"/>
      ${back(24, 15, 22)}
      <path d="M-2.6 3h5.2l1 26h-7.2z" fill="${ROSE}"/><path d="M-15 9h9l6 13 6-13h9v26h-30z" fill="${DARK}" stroke="${EDGE}" stroke-width=".8"/>
      <path d="M-7 58h14l4 14h-22z" fill="${EDGE}"/><path d="M-9 62h18M-10 66h20" stroke="${DARK}" stroke-width="1.4"/>`,
  },
  // A small round window with a red dot. Everything around it stays visible.
  smg: {
    zooms: [1, 1.3], raise: 80, jump: 2.5, shade: 0.08, spread: [0, 0],
    art: `${back(56, 20, 32)}<path d="M-13 40h26l5 20h-36z" fill="${DARK}" stroke="${EDGE}" stroke-width=".8"/>
      <circle r="38" fill="rgb(159 216 255 / .07)" stroke="${DARK}" stroke-width="8"/><circle r="42.4" stroke="${EDGE}"/><circle r="33.8" stroke="${EDGE}" stroke-width=".7"/>
      <rect x="39" y="-7" width="9" height="14" rx="2" fill="${MID}" stroke="${EDGE}" stroke-width=".8"/>
      <circle r="5" fill="rgb(255 77 109 / .28)"/><circle r="2.3" fill="${ROSE}"/>`,
  },
  // A wide open ring, hardly any zoom. The dashed circle is where the pellets go.
  shotgun: {
    zooms: [1, 1.15], raise: 110, jump: 16, shade: 0, spread: [0.1, 0.075],
    art: `<path d="M-13 100L-5 17H5L13 100Z" fill="${MID}" stroke="${EDGE}"/><path d="M-4 100L-1.6 19H1.6L4 100Z" fill="${DARK}"/>
      <path d="M-24 160V80h48v80z" fill="${DARK}" stroke="${EDGE}"/>
      <circle r="72" stroke="${DARK}" stroke-width="5"/><circle r="74.8" stroke="${EDGE}" stroke-width=".8"/><path d="M0 72v14" stroke="${DARK}" stroke-width="12"/>
      <circle class="aim" r="15" stroke-width="1.2" stroke-dasharray="5.9 3.52"/><circle cy="14" r="3" fill="${LIME}"/>`,
  },
  // A wide window with a glowing ring, for every distance.
  rifle: {
    zooms: [1, 1.5, 2.5], raise: 160, jump: 3.5, shade: 0.3, spread: [0, 0],
    art: `${back(54, 30, 44)}<path d="M-44 44h88l5 14h-98z" fill="${DARK}" stroke="${EDGE}" stroke-width=".8"/>
      <rect x="-56" y="-42" width="112" height="86" rx="13" fill="rgb(159 216 255 / .08)" stroke="${DARK}" stroke-width="8"/>
      <rect x="-60.4" y="-46.4" width="120.8" height="94.8" rx="17" stroke="${EDGE}"/><rect x="-51.8" y="-37.8" width="103.6" height="77.6" rx="9" stroke="${EDGE}" stroke-width=".7"/>
      <path d="M-46-32L-20-32-40 34H-46Z" fill="rgb(255 255 255 / .05)"/>
      <g class="aim" stroke-width="1.3"><circle r="15"/><path d="M0-20v6M0 14v6M-20 0h6M14 0h6"/></g><circle class="aim dot" r="1.7"/>`,
  },
  // A big spider sight. It takes long to raise and shakes, but leads well while firing on.
  lmg: {
    zooms: [1, 1.4, 2], raise: 330, jump: 5, shade: 0.18, spread: [0, 0],
    art: `${back(76, 34, 54)}<path d="M-9 62h18v18h-18z" fill="${DARK}" stroke="${EDGE}" stroke-width=".8"/>
      <circle r="66" stroke="${DARK}" stroke-width="7"/><circle r="69.8" stroke="${EDGE}"/>
      <g stroke="${DARK}" stroke-width="2.4"><circle r="38"/><path d="M0-63v47M0 63V16M-63 0h47M63 0H16M-44.500-44.500L-27-27M44.500-44.500L27-27M-44.500 44.500L-27 27M44.500 44.500L27 27"/></g>
      <circle class="aim" r="14" stroke-width="2"/><circle class="aim dot" r="1.8"/>`,
  },
  // A real scope: a lens, everything around it is black.
  sniper: {
    zooms: [1, 2.5, 4], raise: 230, jump: 6, shade: 0, spread: [0, 0],
    art: `<path fill="#04060b" fill-opacity=".95" fill-rule="evenodd" d="M-900-900H900V900H-900ZM-97 0a97 97 0 1 0 194 0a97 97 0 1 0-194 0"/><defs><radialGradient id="lens-edge"><stop offset=".78" stop-color="#04060b" stop-opacity="0"/><stop offset="1" stop-color="#04060b" stop-opacity=".9"/></radialGradient>
        <radialGradient id="lens-shine" cx=".32" cy=".22" r=".4"><stop stop-color="#9fd8ff" stop-opacity=".18"/><stop offset="1" stop-color="#9fd8ff" stop-opacity="0"/></radialGradient></defs>
      <circle r="94" fill="url(#lens-edge)"/><circle r="94" fill="url(#lens-shine)"/>
      <circle r="96" stroke="#05070d" stroke-width="4"/><circle r="99" stroke="${EDGE}" stroke-width="1"/>
      <g class="aim ink"><path d="M-94 0h44M50 0h44M0 94V50" stroke-width="2.6"/><path d="M-50 0h45M5 0h45M0-94v89M0 5v45" stroke-width=".6"/>
      <path d="M-40-3v6M-30-3v6M-20-3v6M-10-2v4M10-2v4M20-3v6M30-3v6M40-3v6M-4 12h8M-6 22h12M-4 32h8M-6 42h12" stroke-width=".7"/></g><circle r="1.3" fill="${ROSE}"/>`,
  },
};

/** While reloading, the weapon comes down from the eye. The zoom stays, so the player is back at once. */
export const looksThroughSight = (weapon: Weapon, zoom: number, reloading: boolean) => zoom > SIGHTS[weapon.id].zooms[0]! && !reloading;

export const spreadOf = (weapon: Weapon, aimed: boolean) => SIGHTS[weapon.id].spread[aimed ? 1 : 0];

/** Where the pellets land besides the middle, as shares of the screen. */
export function pellets(spread: number, aspect: number): { x: number; y: number }[] {
  if (!spread) return [];
  return Array.from({ length: 16 }, (_, i) => {
    const turn = (i / 8) * Math.PI * 2, reach = i < 8 ? spread : spread / 2;
    return { x: 0.5 + (Math.cos(turn) * reach) / aspect, y: 0.5 + Math.sin(turn) * reach };
  });
}
/** Share of the damage when only the edge of the pattern hits. */
export const GRAZE = 0.5;
