import * as THREE from 'three';
import type { Weapon } from './weapons';

type Vec = [number, number, number];
type Part = [size: Vec, at: Vec, colour: number, glow?: boolean];

const DARK = 0x1b2130, MID = 0x39445c, LIGHT = 0x64738f, ACCENT = 0xc8ff4d, GLASS = 0x9fd8ff;

// z points at the player, the muzzle is at negative z.
const PARTS: Record<Weapon['id'], Part[]> = {
  pistol: [
    [[0.42, 0.42, 2.3], [0, 0.2, -0.4], MID],
    [[0.36, 0.3, 2.1], [0, -0.08, -0.35], DARK],
    [[0.34, 1.1, 0.55], [0, -0.7, 0.45], DARK],
    [[0.44, 0.06, 1.5], [0, 0.44, -0.5], LIGHT],
    [[0.45, 0.07, 0.5], [0, 0.2, 0.2], ACCENT, true],
    [[0.08, 0.14, 0.1], [0, 0.52, -1.4], ACCENT, true],
  ],
  rifle: [
    [[0.55, 0.62, 2.6], [0, 0, 0.2], MID],
    [[0.42, 0.42, 2], [0, 0.02, -1.9], DARK],
    [[0.2, 0.2, 1.5], [0, 0.05, -3.3], LIGHT],
    [[0.3, 0.3, 0.4], [0, 0.05, -4], DARK],
    [[0.34, 1.2, 0.6], [0, -0.8, -0.4], DARK],
    [[0.42, 0.5, 1.3], [0, -0.1, 1.9], DARK],
    [[0.3, 0.1, 2.6], [0, 0.37, -0.4], LIGHT],
    [[0.44, 0.4, 0.75], [0, 0.6, 0.25], DARK],
    [[0.3, 0.26, 0.77], [0, 0.61, 0.25], GLASS, true],
    [[0.57, 0.08, 1.2], [0, 0.12, 0.1], ACCENT, true],
    [[0.44, 0.06, 0.9], [0, 0.1, -1.9], ACCENT, true],
  ],
  sniper: [
    [[0.5, 0.6, 3], [0, 0, 0.4], MID],
    [[0.24, 0.24, 4.2], [0, 0.08, -2.9], LIGHT],
    [[0.38, 0.34, 0.6], [0, 0.08, -4.9], DARK],
    [[0.4, 0.4, 1.7], [0, -0.04, -1.5], DARK],
    [[0.3, 0.8, 0.5], [0, -0.6, 0], DARK],
    [[0.44, 0.44, 2], [0, 0.66, 0.1], DARK],
    [[0.54, 0.54, 0.4], [0, 0.66, -0.9], MID],
    [[0.32, 0.32, 0.05], [0, 0.66, 1.12], GLASS, true],
    [[0.52, 0.07, 1.8], [0, 0.14, 0.3], ACCENT, true],
  ],
};

export interface WeaponImages {
  /** The view of the player holding it. */
  held: string;
  side: string;
  /** Where the muzzle is in the held image, 0..1. */
  muzzle: { x: number; y: number };
}

export function buildGun(weapon: Weapon): THREE.Group {
  const gun = new THREE.Group();
  for (const [size, at, color, glow] of PARTS[weapon.id]) {
    const material = glow
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.25 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...at);
    gun.add(mesh);
  }
  return gun;
}

/** Renders each weapon once to images. During play only CSS moves them, so the GPU stays free for the detector. */
export function renderWeapons(weapons: Weapon[]): Map<Weapon['id'], WeaponImages> {
  const images = new Map<Weapon['id'], WeaponImages>();
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(960, 640, false);
  const camera = new THREE.PerspectiveCamera(42, 1.5, 0.1, 50);
  camera.position.set(-1.15, 1.75, 4.2);
  camera.lookAt(0.15, 0.35, -2.4);
  const sideCamera = new THREE.OrthographicCamera(-3.9, 3.9, 2.6, -2.6, 0.1, 50);
  sideCamera.position.set(-10, 0, -0.9);
  sideCamera.lookAt(0, 0, -0.9);
  for (const weapon of weapons) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x2a2440, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.position.set(-3, 5, 3);
    scene.add(sun);
    const gun = buildGun(weapon);
    gun.position.set(0.95, -0.35, 0.3);
    gun.rotation.y = 0.12;
    scene.add(gun);
    renderer.render(scene, camera);
    const held = renderer.domElement.toDataURL('image/png');
    const tip = Math.min(...PARTS[weapon.id].map(([size, at]) => at[2] - size[2] / 2));
    const barrel = PARTS[weapon.id].find(([size, at]) => at[2] - size[2] / 2 === tip)!;
    const point = gun.localToWorld(new THREE.Vector3(0, barrel[1][1], tip)).project(camera);
    gun.position.set(0, 0, 0);
    gun.rotation.y = 0;
    renderer.render(scene, sideCamera);
    const side = renderer.domElement.toDataURL('image/png');
    images.set(weapon.id, { held, side, muzzle: { x: (point.x + 1) / 2, y: (1 - point.y) / 2 } });
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return images;
}
