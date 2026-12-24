import * as THREE from 'three';

export const LIME = 0xc8ff4d, ROSE = 0xff5f7c;

export const solid = (color: number, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
export const glow = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide });

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = material instanceof THREE.MeshStandardMaterial;
  return m;
}
const block = (w: number, h: number, d: number, color: number, x: number, y: number, z: number) =>
  mesh(new THREE.BoxGeometry(w, h, d), solid(color), x, y, z);

/** A bar of constant thickness between two points, for arms and shots. */
export function stretch(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  m.position.copy(a).lerp(b, 0.5);
  m.scale.y = a.distanceTo(b);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
}

/** A figure that holds a phone and looks along its negative z axis. */
export class Figure {
  readonly root = new THREE.Group();
  private readonly upper = new THREE.Group();
  private readonly legs: THREE.Group[] = [];
  private readonly eyes: THREE.Group[] = [];

  constructor(shirt: number, trousers: number, hair: number) {
    const skin = solid(0xf0c3a0), cloth = solid(shirt);
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.13, 0.8, 0);
      leg.add(mesh(new THREE.CapsuleGeometry(0.105, 0.52, 6, 14), solid(trousers), 0, -0.38, 0));
      leg.add(mesh(new THREE.CapsuleGeometry(0.085, 0.12, 6, 12).rotateX(Math.PI / 2), solid(0xf4f7ff), 0, -0.72, -0.06));
      this.legs.push(leg);
      const arm = mesh(new THREE.CylinderGeometry(0.062, 0.075, 1, 12), cloth);
      stretch(arm, new THREE.Vector3(side * 0.13, 1.42, -0.46), new THREE.Vector3(side * 0.29, 1.28, 0));
      this.upper.add(arm, mesh(new THREE.SphereGeometry(0.075, 16, 12), skin, side * 0.13, 1.43, -0.48));
      const eye = new THREE.Group();
      eye.position.set(side * 0.075, 1.7, -0.165);
      const white = mesh(new THREE.SphereGeometry(0.052, 20, 14), solid(0xffffff, 0.35));
      white.scale.set(0.85, 1.1, 0.6);
      const pupil = mesh(new THREE.SphereGeometry(0.026, 14, 10), solid(0x0b0e16, 0.2), 0, 0, -0.024);
      eye.add(white, pupil);
      this.eyes.push(eye);
      this.upper.add(eye);
    }
    const torso = mesh(new THREE.CapsuleGeometry(0.25, 0.32, 8, 20), cloth, 0, 1.08, 0);
    torso.scale.z = 0.72;
    const top = mesh(new THREE.SphereGeometry(0.215, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), solid(hair), 0, 1.7, 0.02);
    top.rotation.x = 0.35;
    this.upper.add(torso, mesh(new THREE.SphereGeometry(0.2, 24, 18), skin, 0, 1.68, 0), top);
    this.upper.add(block(0.32, 0.16, 0.025, 0x10131d, 0, 1.47, -0.55), mesh(new THREE.PlaneGeometry(0.29, 0.13), glow(0xbfe6ff), 0, 1.47, -0.535));
    this.root.add(this.upper, ...this.legs);
  }

  /** `stride` is the phase of the walk, null stands still. `crouch` goes from 0 to 1. */
  pose(stride: number | null, crouch = 0) {
    const swing = stride === null ? 0 : Math.sin(stride) * 0.45;
    this.legs.forEach((leg, i) => {
      leg.rotation.x = i ? swing : -swing;
      leg.scale.y = 1 - crouch * 0.68;
      leg.position.y = 0.8 * (1 - crouch * 0.68);
    });
    // Fully crouched, the head is lower than the backrest of the sofa.
    this.upper.position.y = -0.95 * crouch + (stride === null ? 0 : Math.abs(Math.cos(stride)) * 0.03);
  }

  /** Eyes: `side` from -1 to 1, `wide` 1 is normal, `blink` 0 is open. */
  look(side: number, wide = 1, blink = 0) {
    for (const eye of this.eyes) {
      eye.scale.set(wide, wide * Math.max(0.08, 1 - blink), wide);
      eye.children[1]!.position.x = side * 0.022;
    }
  }

  /** Leans back, for the kick of a shot or a hit. */
  lean(amount: number) {
    this.upper.rotation.x = amount;
  }

  face(target: THREE.Vector3) {
    this.root.rotation.y = Math.atan2(this.root.position.x - target.x, this.root.position.z - target.z);
  }

  point(height: number) {
    return this.root.position.clone().add(new THREE.Vector3(0, height, 0));
  }
}

export function buildRoom(): THREE.Group {
  const room = new THREE.Group();
  room.add(
    block(6.4, 0.2, 6, 0x3c4668, 0, -0.1, 0),
    block(6.4, 2.6, 0.16, 0x2b3454, 0, 1.3, -3),
    block(0.16, 2.6, 6, 0x252d4a, 3.2, 1.3, 0),
  );
  const rug = mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.03, 56), solid(0x55649a), -0.1, 0.015, 0.5);
  room.add(rug, mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.034, 56), solid(0x6476b3), -0.1, 0.016, 0.5));
  // Sofa: the backrest points to the back wall, that is what the opponent hides behind.
  room.add(
    block(1.9, 0.42, 0.75, 0x7f8fd0, 1.2, 0.25, -1.35), block(1.9, 0.95, 0.2, 0x7484c6, 1.2, 0.48, -1.72),
    block(0.2, 0.62, 0.8, 0x6d7dbe, 0.2, 0.31, -1.37), block(0.2, 0.62, 0.8, 0x6d7dbe, 2.2, 0.31, -1.37),
    block(0.42, 0.34, 0.14, LIME, 0.62, 0.62, -1.5),
  );
  // Door, picture, shelf, plant and lamp make it look like a home.
  room.add(
    block(1, 2.05, 0.06, 0x4c5a88, -2, 1.02, -2.9), mesh(new THREE.SphereGeometry(0.05, 14, 10), solid(0xdfe6ff, 0.3), -1.64, 1, -2.84),
    block(0.9, 0.62, 0.05, 0xf4f7ff, 1.1, 1.75, -2.9), block(0.78, 0.5, 0.06, 0x5fb6ff, 1.1, 1.75, -2.89),
    block(0.4, 1.5, 1.2, 0x4c5a88, 2.92, 0.75, 1.3), block(0.36, 0.3, 0.34, ROSE, 2.88, 1.65, 1.05), block(0.3, 0.2, 0.3, 0xf4f7ff, 2.88, 1.6, 1.55),
    mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.36, 20), solid(0xf4f7ff), -0.75, 0.18, -2.5),
  );
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(new THREE.SphereGeometry(0.17, 14, 10), solid(i % 2 ? 0x4fbf86 : 0x3da473), -0.75, 0.62, -2.5);
    leaf.scale.set(0.55, 1.9, 0.4);
    leaf.rotation.set(Math.cos(i * 0.9) * 0.55, i * 0.9, Math.sin(i * 0.9) * 0.55);
    leaf.position.x += Math.sin(i * 0.9) * -0.16;
    leaf.position.z += Math.cos(i * 0.9) * 0.16;
    room.add(leaf);
  }
  return room;
}

export function freeScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
  renderer.dispose();
}
