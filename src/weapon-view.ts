import * as THREE from 'three';
import { gunPose } from './gun-pose';
import { buildWeapon, type Gun } from './weapon-models';
import type { Weapon, WeaponId } from './weapons';

function studio() {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(-3, 5, 3);
  const rim = new THREE.DirectionalLight(0x9fb4ff, 1.2);
  rim.position.set(4, 2, -4);
  scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x2a2440, 2.2), sun, rim);
  return scene;
}

/** The view of the player who holds the weapon. */
function heldCamera() {
  const camera = new THREE.PerspectiveCamera(42, 1.5, 0.1, 50);
  camera.position.set(-1.15, 1.75, 4.2);
  camera.lookAt(0.15, 0.35, -2.4);
  return camera;
}
const HELD_AT = new THREE.Vector3(0.95, -0.35, 0.3);
const HELD_TURN = 0.12;

export interface WeaponImages { held: string; side: string }

/** Still pictures for buttons and for the tutorial. */
export function renderWeapons(weapons: Weapon[]): Map<WeaponId, WeaponImages> {
  const images = new Map<WeaponId, WeaponImages>();
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  const camera = heldCamera();
  const side = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  side.position.set(-10, 0, 0);
  side.lookAt(0, 0, 0);
  for (const weapon of weapons) {
    const scene = studio(), { root } = buildWeapon(weapon);
    scene.add(root);
    root.position.copy(HELD_AT);
    root.rotation.y = HELD_TURN;
    renderer.setSize(720, 480, false);
    renderer.render(scene, camera);
    const held = renderer.domElement.toDataURL('image/png');

    // From the side, every weapon fills its picture, but small ones stay a little smaller.
    root.position.set(0, 0, 0);
    root.rotation.y = 0;
    const bounds = new THREE.Box3().setFromObject(root), middle = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(new THREE.Vector3());
    const half = Math.max(size.z / 2, size.y, 1.9) * 1.06;
    Object.assign(side, { left: -half, right: half, top: half / 2, bottom: -half / 2 });
    side.position.set(-10, middle.y, middle.z);
    side.updateProjectionMatrix();
    renderer.setSize(480, 240, false);
    renderer.render(scene, side);
    images.set(weapon.id, { held, side: renderer.domElement.toDataURL('image/png') });
    free(root);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return images;
}

function free(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
}

interface Casing { mesh: THREE.Mesh; born: number; way: THREE.Vector3 }
const CASING_MS = 650;

/**
 * The weapon in the hand of the player, in real 3D. It only draws while something moves,
 * so the graphics chip is free for the detector the rest of the time.
 */
export class GunView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = studio();
  private readonly camera = heldCamera();
  private readonly holder = new THREE.Group();
  private readonly guns = new Map<WeaponId, Gun>();
  private readonly flash = new THREE.Group();
  private readonly flashLight = new THREE.PointLight(0xe6ffa6, 0, 9, 1.4);
  private readonly casings: Casing[] = [];
  private weapon: Weapon | undefined;
  private shotAt = -Infinity;
  private drawnAt = -Infinity;
  private reloadAt = -Infinity;
  private shots = 0;
  private dirty = true;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.holder.position.copy(HELD_AT);
    this.holder.rotation.y = HELD_TURN;
    const spike = (length: number, width: number, colour: number, turn: number) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(width, length, 4), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.92 }));
      m.position.set(Math.cos(turn) * length * 0.42, Math.sin(turn) * length * 0.42, -0.1);
      m.rotation.z = turn - Math.PI / 2;
      this.flash.add(m);
    };
    for (let i = 0; i < 6; i++) spike(i % 2 ? 0.75 : 1.15, 0.17, i % 2 ? 0xc8ff4d : 0xf4ffd6, (i / 6) * Math.PI * 2 + 0.3);
    const front = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.6, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    front.rotation.x = -Math.PI / 2;
    front.position.z = -0.7;
    this.flash.add(front, new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })));
    this.scene.add(this.holder, this.flashLight);
    this.holder.add(this.flash);
  }

  equip(weapon: Weapon, now: number) {
    if (this.weapon) this.guns.get(this.weapon.id)!.root.visible = false;
    let gun = this.guns.get(weapon.id);
    if (!gun) {
      gun = buildWeapon(weapon);
      this.guns.set(weapon.id, gun);
      this.holder.add(gun.root);
    }
    gun.root.visible = true;
    this.flash.position.copy(gun.muzzle);
    this.weapon = weapon;
    this.drawnAt = now;
    this.shotAt = this.reloadAt = -Infinity;
    this.dirty = true;
  }

  fire(now: number) {
    this.shotAt = now;
    this.shots++;
    this.flash.rotation.z = this.shots * 1.7;
    this.flash.scale.setScalar(0.8 + (this.shots % 3) * 0.18 + this.weapon!.kick * 0.15);
    // A revolver keeps its casings, the pump throws them out a moment later.
    if (this.weapon!.id !== 'revolver') this.eject(now + (this.weapon!.delay > 600 ? this.weapon!.delay * 0.45 : 20));
  }

  startReload(now: number) { this.reloadAt = now; }
  stopReload() { this.reloadAt = -Infinity; this.dirty = true; }

  private eject(born: number) {
    const old = this.casings.length >= 8 ? this.casings.shift() : undefined;
    const big = this.weapon!.id === 'shotgun';
    const mesh = old?.mesh ?? new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.6 }));
    (mesh.material as THREE.MeshStandardMaterial).color.set(big ? 0xff5f7c : 0xe9d9a8);
    mesh.scale.setScalar(big ? 1.5 : 1);
    if (!old) this.holder.add(mesh);
    const n = this.shots;
    this.casings.push({ mesh, born, way: new THREE.Vector3(2.6 + (n % 3) * 0.4, 3.4 + (n % 4) * 0.35, 0.7 + (n % 2) * 0.6) });
  }

  /** Call this for every frame. */
  draw(now: number) {
    const { weapon, canvas } = this;
    if (!weapon) return;
    const w = canvas.clientWidth, h = canvas.clientHeight, ratio = Math.min(devicePixelRatio, 1.5);
    if (w && (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio))) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(w, h, false);
      this.dirty = true;
    }
    const pose = gunPose(weapon, { shot: now - this.shotAt, drawn: now - this.drawnAt, reload: now - this.reloadAt, shots: this.shots });
    const flying = this.casings.some((c) => now - c.born < CASING_MS);
    if (!pose.busy && !flying && !this.dirty) return;
    // One more picture after the last movement, so everything comes to rest.
    this.dirty = pose.busy || flying;

    const { root, moving } = this.guns.get(weapon.id)!;
    // Short weapons are held a little closer to the middle.
    const near = weapon.id === 'pistol' || weapon.id === 'revolver' || weapon.id === 'smg' ? 0.32 : 0;
    root.position.set(pose.side - near, pose.up + near, pose.back - near);
    root.rotation.set(pose.pitch, 0, pose.roll);
    if (moving.slide) moving.slide.position.z = pose.slide;
    if (moving.pump) moving.pump.position.z = pose.pump * 0.85;
    if (moving.bolt) {
      moving.bolt.position.z = pose.bolt * (weapon.id === 'revolver' ? 0.12 : 0.7);
      moving.bolt.rotation.z = pose.boltTurn * 0.5;
    }
    if (moving.mag) {
      moving.mag.visible = pose.magShown;
      moving.mag.position.y = -pose.magDrop;
    }
    if (moving.cylinder) {
      moving.cylinder.rotation.z = pose.cylinderTurn;
      moving.cylinder.position.x = -pose.cylinderOut * 0.5;
    }
    if (moving.crane) {
      moving.crane.visible = pose.cylinderOut > 0.05;
      moving.crane.scale.x = Math.max(0.05, pose.cylinderOut);
    }
    this.flash.visible = pose.flash;
    this.flash.position.copy(this.guns.get(weapon.id)!.muzzle).applyEuler(root.rotation).add(root.position);
    this.flashLight.intensity = pose.flash ? 60 : 0;
    this.flashLight.position.copy(this.holder.localToWorld(this.flash.position.clone()));
    for (const { mesh, born, way } of this.casings) {
      const s = (now - born) / 1000;
      mesh.visible = s > 0 && s * 1000 < CASING_MS;
      mesh.position.set(0.3 + way.x * s, 0.3 + way.y * s - 8 * s * s, 0.2 + way.z * s);
      mesh.rotation.set(s * 14, s * 9, s * 17);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
