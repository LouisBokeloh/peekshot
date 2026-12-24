import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Weapon, WeaponId } from './weapons';

/** Parts that move on their own during an animation. */
export type Moving = 'slide' | 'mag' | 'pump' | 'bolt' | 'cylinder' | 'crane';
interface Part { size: [number, number, number]; at: [number, number, number]; colour: number; round?: boolean; glow?: boolean; tilt?: number; moving?: Moving }

const DARK = 0x1b2130, MID = 0x39445c, LIGHT = 0x64738f, STEEL = 0x8c9bb8, ACCENT = 0xc8ff4d, GLASS = 0x9fd8ff, ROSE = 0xff5f7c;

// z points at the player, the muzzle is at negative z.
const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: number, extra: Partial<Part> = {}): Part =>
  ({ size: [w, h, d], at: [x, y, z], colour, ...extra });
/** A tube along the barrel. */
const tube = (thick: number, length: number, x: number, y: number, z: number, colour: number, extra: Partial<Part> = {}): Part =>
  ({ size: [thick, thick, length], at: [x, y, z], colour, round: true, ...extra });
const light = (w: number, h: number, d: number, x: number, y: number, z: number, extra: Partial<Part> = {}): Part =>
  box(w, h, d, x, y, z, ACCENT, { glow: true, ...extra });

const PARTS: Record<WeaponId, Part[]> = {
  pistol: [
    box(0.42, 0.4, 2.3, 0, 0.22, -0.4, MID, { moving: 'slide' }),
    box(0.43, 0.3, 0.06, 0, 0.22, 0.36, DARK, { moving: 'slide' }), box(0.43, 0.3, 0.06, 0, 0.22, 0.52, DARK, { moving: 'slide' }),
    light(0.08, 0.14, 0.1, 0, 0.48, -1.4, { moving: 'slide' }), light(0.44, 0.07, 0.6, 0, 0.24, -0.6, { moving: 'slide' }),
    tube(0.2, 0.5, 0, 0.2, -1.6, STEEL), box(0.36, 0.26, 2.1, 0, -0.08, -0.35, DARK),
    box(0.36, 1.15, 0.58, 0, -0.68, 0.45, DARK, { tilt: 0.18 }), box(0.28, 1.1, 0.4, 0, -0.74, 0.44, STEEL, { moving: 'mag', tilt: 0.18 }),
    box(0.1, 0.32, 0.5, 0, -0.34, -0.15, DARK),
  ],
  revolver: [
    tube(0.34, 1.9, 0, 0.26, -1.35, STEEL), box(0.16, 0.16, 1.8, 0, 0.45, -1.3, MID), tube(0.2, 1.5, 0, 0, -1.2, MID),
    tube(0.66, 0.74, 0, 0.12, 0, LIGHT, { moving: 'cylinder' }), light(0.68, 0.09, 0.3, 0, 0.12, 0, { moving: 'cylinder' }), light(0.09, 0.68, 0.3, 0, 0.12, 0, { moving: 'cylinder' }),
    box(0.4, 0.2, 1.2, 0, 0.5, 0.1, MID), box(0.4, 0.84, 0.3, 0, 0.1, 0.55, MID),
    // The lower frame, and the arm that holds the cylinder while it is swung out.
    box(0.34, 0.16, 1.3, 0, -0.3, 0.05, MID), box(0.34, 0.6, 0.22, 0, -0.06, -0.52, MID), box(0.5, 0.14, 0.14, -0.25, 0.1, -0.44, STEEL, { moving: 'crane' }),
    box(0.36, 1.1, 0.56, 0, -0.55, 0.85, 0x6b4630, { tilt: 0.32 }), box(0.14, 0.32, 0.18, 0, 0.62, 0.72, DARK, { moving: 'bolt' }),
    light(0.08, 0.16, 0.12, 0, 0.6, -2.1),
  ],
  smg: [
    box(0.5, 0.56, 1.9, 0, 0.05, 0, MID), tube(0.3, 0.9, 0, 0.08, -1.3, DARK), tube(0.18, 0.5, 0, 0.08, -1.9, STEEL),
    box(0.3, 0.12, 1.6, 0, 0.38, -0.1, DARK), box(0.2, 0.2, 0.2, 0, 0.5, -0.8, ACCENT, { glow: true }),
    box(0.3, 1.3, 0.42, 0, -0.75, -0.5, LIGHT, { moving: 'mag', tilt: -0.12 }), box(0.32, 0.9, 0.5, 0, -0.58, 0.6, DARK, { tilt: 0.2 }),
    box(0.12, 0.12, 0.34, 0.31, 0.18, 0.1, STEEL, { moving: 'slide' }), box(0.16, 0.16, 1, 0, 0.12, 1.4, DARK), box(0.34, 0.6, 0.14, 0, 0, 1.9, DARK),
    light(0.52, 0.08, 0.9, 0, 0.02, -0.2), box(0.52, 0.08, 0.3, 0, 0.02, 0.6, ROSE, { glow: true }),
  ],
  shotgun: [
    tube(0.34, 3.2, 0, 0.24, -1.9, STEEL), tube(0.28, 2.7, 0, -0.06, -1.7, MID), box(0.52, 0.62, 1.6, 0, 0.08, 0.2, MID),
    box(0.54, 0.42, 1, 0, -0.08, -1.7, 0x6b4630, { moving: 'pump' }), box(0.56, 0.05, 0.9, 0, -0.02, -1.7, DARK, { moving: 'pump' }),
    box(0.4, 0.5, 1.6, 0, -0.16, 1.7, 0x6b4630, { tilt: 0.12 }), box(0.32, 0.8, 0.46, 0, -0.5, 0.75, 0x6b4630, { tilt: 0.4 }),
    light(0.54, 0.08, 0.7, 0, 0.16, 0.2), light(0.1, 0.12, 0.12, 0, 0.46, -3.3), box(0.2, 0.1, 1.2, 0, 0.44, 0.1, DARK),
    box(0.14, 0.24, 0.5, 0.24, 0.14, 0.1, ROSE, { glow: true, moving: 'mag' }),
  ],
  rifle: [
    box(0.55, 0.62, 2.6, 0, 0, 0.2, MID), box(0.44, 0.44, 2, 0, 0.02, -1.9, DARK), tube(0.2, 1.5, 0, 0.05, -3.3, STEEL), tube(0.32, 0.45, 0, 0.05, -4, DARK),
    box(0.32, 1.25, 0.6, 0, -0.8, -0.4, LIGHT, { moving: 'mag', tilt: -0.15 }), box(0.32, 0.9, 0.46, 0, -0.62, 0.95, DARK, { tilt: 0.25 }),
    box(0.42, 0.5, 1.3, 0, -0.1, 1.9, DARK), box(0.3, 0.1, 2.6, 0, 0.37, -0.4, LIGHT), box(0.44, 0.4, 0.75, 0, 0.62, 0.25, DARK),
    box(0.3, 0.26, 0.77, 0, 0.63, 0.25, GLASS, { glow: true }), box(0.12, 0.12, 0.36, 0.33, 0.16, 0.5, STEEL, { moving: 'slide' }),
    light(0.57, 0.08, 1.2, 0, 0.12, -0.2), light(0.46, 0.06, 0.9, 0, 0.1, -1.9),
  ],
  lmg: [
    box(0.68, 0.72, 2.6, 0, 0, 0.3, MID), tube(0.46, 1.8, 0, 0.08, -1.8, DARK), tube(0.26, 1.5, 0, 0.08, -3.2, STEEL), tube(0.4, 0.4, 0, 0.08, -3.9, DARK),
    box(0.9, 0.85, 0.95, -0.05, -0.72, -0.2, LIGHT, { moving: 'mag' }), light(0.92, 0.1, 0.6, -0.05, -0.62, -0.2, { moving: 'mag' }),
    box(0.34, 0.9, 0.48, 0, -0.7, 1.2, DARK, { tilt: 0.25 }), box(0.5, 0.6, 1.3, 0, -0.08, 2.2, DARK),
    box(0.16, 0.34, 0.2, 0, 0.48, -0.75, DARK), box(0.16, 0.34, 0.2, 0, 0.48, 0.05, DARK), box(0.22, 0.12, 1.1, 0, 0.68, -0.35, LIGHT), tube(0.4, 0.24, 0, 0.08, -3.05, DARK), box(0.14, 0.14, 0.4, 0.4, 0.14, 0.7, STEEL, { moving: 'slide' }),
    tube(0.1, 1.3, -0.17, -0.16, -2.45, STEEL, { tilt: 0.16 }), tube(0.1, 1.3, 0.17, -0.16, -2.45, STEEL, { tilt: 0.16 }), light(0.7, 0.08, 1.6, 0, 0.16, 0.3),
  ],
  sniper: [
    box(0.5, 0.6, 3, 0, 0, 0.4, MID), tube(0.24, 4.2, 0, 0.08, -2.9, STEEL), box(0.4, 0.34, 0.6, 0, 0.08, -4.9, DARK), box(0.42, 0.4, 1.7, 0, -0.04, -1.5, DARK),
    box(0.32, 0.75, 0.55, 0, -0.55, -0.1, LIGHT, { moving: 'mag' }), box(0.32, 0.85, 0.46, 0, -0.6, 1.1, DARK, { tilt: 0.3 }), box(0.42, 0.62, 1.2, 0, -0.1, 2.3, DARK),
    tube(0.44, 2, 0, 0.68, 0.1, DARK), tube(0.56, 0.5, 0, 0.68, -1, MID), tube(0.4, 0.06, 0, 0.68, 1.12, GLASS, { glow: true }),
    box(0.14, 0.3, 0.2, 0, 0.42, -0.5, DARK), box(0.14, 0.3, 0.2, 0, 0.42, 0.6, DARK),
    tube(0.13, 0.7, 0.3, 0.2, 0.9, STEEL, { moving: 'bolt' }), box(0.36, 0.13, 0.13, 0.46, 0.16, 1.2, STEEL, { moving: 'bolt' }), light(0.52, 0.07, 1.8, 0, 0.14, 0.1),
  ],
};

export interface Gun {
  root: THREE.Group;
  moving: Partial<Record<Moving, THREE.Group>>;
  muzzle: THREE.Vector3;
}

export function buildWeapon(weapon: Weapon): Gun {
  const root = new THREE.Group(), moving: Gun['moving'] = {};
  const muzzle = new THREE.Vector3(0, 0, Infinity);
  for (const part of PARTS[weapon.id]) {
    const [w, h, d] = part.size;
    const geometry = part.round
      ? new THREE.CylinderGeometry(w / 2, w / 2, d, 20).rotateX(Math.PI / 2)
      : new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.16);
    const material = part.glow
      ? new THREE.MeshBasicMaterial({ color: part.colour })
      : new THREE.MeshStandardMaterial({ color: part.colour, roughness: 0.42, metalness: 0.3 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...part.at);
    mesh.rotation.x = part.tilt ?? 0;
    const front = part.at[2] - d / 2;
    if (front < muzzle.z) muzzle.set(part.at[0], part.at[1], front);
    if (!part.moving) { root.add(mesh); continue; }
    let group = moving[part.moving];
    if (!group) {
      group = moving[part.moving] = new THREE.Group();
      // The cylinder of the revolver turns around its own middle, the others only slide.
      if (part.moving === 'cylinder') group.position.set(0, part.at[1], 0);
      group.userData.home = group.position.clone();
      root.add(group);
    }
    mesh.position.sub(group.userData.home as THREE.Vector3);
    group.add(mesh);
  }
  return { root, moving, muzzle };
}
