import * as THREE from 'three';
import { FULL_HP, STEPS, ease, hpAt, lastShot, type Step } from './tutorial-steps';
import { buildGun } from './weapon-view';
import { WEAPONS } from './weapons';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const LIME = 0xc8ff4d, ROSE = 0xff5f7c;

const solid = (color: number, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
const glow = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide });

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = material instanceof THREE.MeshStandardMaterial;
  return m;
}
const block = (w: number, h: number, d: number, color: number, x: number, y: number, z: number) =>
  mesh(new THREE.BoxGeometry(w, h, d), solid(color), x, y, z);

/** A bar of constant thickness between two points, for arms and shots. */
function stretch(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  m.position.copy(a).lerp(b, 0.5);
  m.scale.y = a.distanceTo(b);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
}

/** A figure that holds a phone and looks along its negative z axis. */
class Figure {
  readonly root = new THREE.Group();
  private readonly upper = new THREE.Group();
  private readonly legs: THREE.Group[] = [];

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
      this.upper.add(mesh(new THREE.SphereGeometry(0.022, 10, 8), solid(0x141826), side * 0.07, 1.7, -0.185));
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
    this.upper.position.y = -0.8 * 0.68 * crouch + (stride === null ? 0 : Math.abs(Math.cos(stride)) * 0.03);
  }

  face(target: THREE.Vector3) {
    this.root.rotation.y = Math.atan2(this.root.position.x - target.x, this.root.position.z - target.z);
  }

  point(height: number) {
    return this.root.position.clone().add(new THREE.Vector3(0, height, 0));
  }
}

function buildRoom(): THREE.Group {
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

class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  private readonly phoneCamera = new THREE.PerspectiveCamera(46, 2, 0.1, 30);
  private readonly home = new THREE.Group();
  private readonly shop = new THREE.Group();
  private readonly me = new Figure(LIME, 0x313b5e, 0x2a2230);
  private readonly rival = new Figure(ROSE, 0xe8ecfb, 0x6b4630);
  private readonly tracer = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), glow(0xf1ffc9));
  private readonly spark = mesh(new THREE.IcosahedronGeometry(0.12, 0), glow(0xe6ffa6, 0.75));
  private readonly scanner = new THREE.Group();
  private readonly progress = mesh(new THREE.RingGeometry(0.62, 0.72, 72, 1, Math.PI / 2, -Math.PI * 2), glow(LIME));
  private readonly sweep = mesh(new THREE.TorusGeometry(0.48, 0.014, 8, 56), glow(LIME));

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.autoClear = false;
    const sun = new THREE.DirectionalLight(0xfff4e6, 2.6);
    sun.position.set(-3.5, 6.5, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
    this.scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x474a78, 1.9), sun);

    const track = mesh(new THREE.RingGeometry(0.62, 0.72, 72), glow(0xffffff, 0.2));
    track.rotation.x = this.progress.rotation.x = this.sweep.rotation.x = -Math.PI / 2;
    track.position.y = 0.045;
    this.progress.position.y = 0.05;
    this.scanner.add(track, this.progress, this.sweep);
    this.home.add(buildRoom(), this.me.root, this.rival.root, this.tracer, this.spark, this.scanner);

    WEAPONS.forEach((weapon, i) => {
      const stand = new THREE.Group(), gun = buildGun(weapon);
      gun.scale.setScalar(0.36);
      gun.position.y = 1.15;
      gun.name = 'gun';
      stand.add(gun, mesh(new THREE.CylinderGeometry(0.6, 0.68, 0.3, 48), solid(0x3c4668), 0, 0.15, 0));
      const rim = mesh(new THREE.TorusGeometry(0.6, 0.018, 8, 64), glow(LIME), 0, 0.3, 0);
      rim.rotation.x = Math.PI / 2;
      stand.add(rim);
      stand.position.x = (i - 1) * 1.75;
      this.shop.add(stand);
    });
    this.scene.add(this.home, this.shop);
  }

  private resize(): { w: number; h: number; wide: boolean } {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, ratio = Math.min(devicePixelRatio, 2);
    const wide = w > h;
    if (this.canvas.width !== Math.floor(w * ratio) || this.canvas.height !== Math.floor(h * ratio)) {
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      // The text covers the left (wide) or the lower part (tall), so the scene moves out of its way.
      this.camera.setViewOffset(w, h, wide ? -w * 0.2 : 0, h * (wide ? 0.09 : 0.2), w, h);
    }
    return { w, h, wide };
  }

  /** Draws one moment. The result tells the phone display whether a shot would hit. */
  draw(step: Step, t: number, clock: number, phone: HTMLElement) {
    const { w, h, wide } = this.resize();
    const { me, rival } = this;
    const inShop = step.id === 'soon';
    this.home.visible = !inShop;
    this.shop.visible = inShop;

    const wave = (t / step.length) * Math.PI * 2;
    me.root.position.set(-1.45, 0, 1.7);
    rival.root.position.set(1.05, 0, -0.35);
    me.pose(null);
    rival.pose(null);
    let aim = new THREE.Vector3();
    let onTarget = false;

    if (step.id === 'idea') {
      me.root.position.x += Math.sin(wave) * 0.45;
      rival.root.position.x -= Math.sin(wave) * 0.75;
      me.pose(clock * 7);
      rival.pose(clock * 7 + 1);
      aim = rival.point(1.15);
      onTarget = true;
      rival.face(me.root.position);
    } else if (step.id === 'scan') {
      const done = ease(t, 0.7, 5);
      aim = rival.point(1.05);
      onTarget = true;
      rival.face(me.root.position);
      rival.root.rotation.y += done * Math.PI * 2;
      this.scanner.position.copy(rival.root.position);
      const index = this.progress.geometry.index!;
      this.progress.geometry.setDrawRange(0, Math.round((done * index.count) / 6) * 6);
      this.sweep.position.y = 0.95 + Math.sin(clock * 2.6) * 0.75;
      this.sweep.visible = done < 1;
    } else if (step.id === 'shoot') {
      rival.face(me.root.position);
      rival.pose(null, ease(t, 5, 5.5) * 0.75);
      aim = rival.point(1.12).lerp(rival.point(1.68), ease(t, 2.7, 3.3) - ease(t, 3.8, 4.2));
      aim.x -= (1 - ease(t, 0.3, 1.4)) * 1.5;
      onTarget = t > 1.05 && t < 5.1;
    } else if (step.id === 'cover') {
      const up = ease(t, 2.6, 3.1) - ease(t, 4.6, 5.1);
      rival.root.position.set(1.2, 0, -2.2);
      rival.face(me.root.position);
      rival.pose(null, 1 - up);
      aim = new THREE.Vector3(1.2, 0.72 + up * 0.55, -1.85);
      onTarget = up > 0.6;
    }
    me.face(aim);
    this.scanner.visible = step.id === 'scan';

    const shot = lastShot(step, t, 0.12);
    this.tracer.visible = this.spark.visible = !!shot;
    if (shot) {
      const muzzle = me.root.localToWorld(new THREE.Vector3(0, 1.47, -0.6));
      stretch(this.tracer, muzzle, aim);
      this.spark.position.copy(aim);
      this.spark.scale.setScalar(0.5 + (t - shot.at) * 6);
      this.spark.rotation.set(clock * 9, clock * 7, 0);
    }

    if (inShop) {
      for (const [i, stand] of this.shop.children.entries()) {
        const gun = stand.getObjectByName('gun')!;
        gun.rotation.y = clock * 0.8 + i * 0.9;
        gun.position.y = 1.15 + Math.sin(clock * 1.6 + i) * 0.05;
      }
      const far = wide ? 9.6 : 21;
      this.camera.position.set(0, far * 0.24, far);
      this.camera.lookAt(0, 0.75, 0);
    } else {
      const angle = -0.22 + Math.sin(clock * 0.25) * 0.1, far = wide ? 9.6 : 14;
      this.camera.position.set(Math.sin(angle) * far, far * 0.52, Math.cos(angle) * far);
      this.camera.lookAt(0.1, 0.75, -0.3);
    }

    const { renderer } = this;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
    renderer.clear();
    renderer.render(this.scene, this.camera);

    if (step.phone) {
      // The same scene once more, seen by the phone, right inside the phone frame on the page.
      const box = phone.getBoundingClientRect(), page = this.canvas.getBoundingClientRect();
      const x = box.left - page.left, y = page.bottom - box.bottom;
      this.phoneCamera.aspect = box.width / box.height;
      this.phoneCamera.updateProjectionMatrix();
      this.phoneCamera.position.copy(me.root.localToWorld(new THREE.Vector3(0, 1.5, -0.7)));
      this.phoneCamera.lookAt(aim);
      this.tracer.visible = false;
      renderer.setScissorTest(true);
      renderer.setScissor(x, y, box.width, box.height);
      renderer.setViewport(x, y, box.width, box.height);
      renderer.clear();
      renderer.render(this.scene, this.phoneCamera);
    }
    return { onTarget };
  }

  dispose() {
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    this.renderer.dispose();
  }
}

export type TutorialEnd = 'play' | 'close';

/** Runs the tutorial until the player finishes or skips it. `gunImage` is the weapon as the player holds it. */
export function runTutorial(gunImage: string): Promise<TutorialEnd> {
  const root = $('tutorial'), phone = $('phone'), next = $('tutorial-next'), back = $('tutorial-back');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A fresh canvas each time: a closed WebGL context cannot be used again.
  const canvas = document.createElement('canvas');
  $('tutorial-stage').replaceChildren(canvas);
  $<HTMLImageElement>('phone-gun').src = gunImage;
  root.hidden = false;

  let stage: Stage | undefined;
  try {
    stage = new Stage(canvas);
  } catch (error) {
    console.warn('No 3D here, the tutorial shows only its text', error);
    root.classList.add('flat');
  }

  let index = 0;
  let began = performance.now();
  let request = 0;
  let floatFor: number | undefined;

  const show = (to: number) => {
    index = to;
    began = performance.now();
    floatFor = undefined;
    const step = STEPS[index]!;
    $('tutorial-title').textContent = step.title;
    $('tutorial-text').textContent = step.text;
    $('tutorial-count').textContent = `${index + 1} von ${STEPS.length}`;
    [...$('tutorial-dots').children].forEach((dot, i) => dot.classList.toggle('on', i <= index));
    back.hidden = index === 0;
    next.textContent = index === STEPS.length - 1 ? 'Kamera starten' : 'Weiter';
    phone.hidden = !step.phone || !stage;
    $('phone-hp').hidden = step.id !== 'shoot' && step.id !== 'cover';
    $('phone-float').textContent = '';
    const card = $('tutorial-card');
    card.classList.remove('in');
    void card.offsetWidth; // restarts the animation
    card.classList.add('in');
  };

  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    if (!stage) return;
    const step = STEPS[index]!;
    const clock = still ? step.still : (now - began) / 1000;
    const t = Math.max(0, clock) % step.length;
    const { onTarget } = stage.draw(step, t, clock, phone);
    if (!step.phone) return;
    phone.classList.toggle('on', onTarget);
    phone.classList.toggle('kick', !!lastShot(step, t, 0.09));
    $('phone-hp-fill').style.transform = `scaleX(${hpAt(step, t) / FULL_HP})`;
    $('phone-tag').textContent = step.id === 'scan' ? (t > 5 ? 'Spieler 1 gemerkt' : 'Wird gescannt') : '';

    const shot = lastShot(step, t, 0.55);
    if (shot?.at !== floatFor) {
      floatFor = shot?.at;
      const label = !shot ? '' : !shot.damage ? 'Daneben' : hpAt(step, t) ? `+${shot.damage}` : 'Raus!';
      const float = $('phone-float');
      float.textContent = label;
      float.classList.toggle('head', !!shot?.head);
      float.classList.toggle('miss', shot?.damage === 0);
    }
  };

  $('tutorial-dots').replaceChildren(...STEPS.map(() => document.createElement('i')));
  show(0);
  request = requestAnimationFrame(frame);

  return new Promise((resolve) => {
    const events = new AbortController();
    const on = (node: HTMLElement | Document, type: string, run: (event: Event) => void) =>
      node.addEventListener(type, run, { signal: events.signal });
    const end = (result: TutorialEnd) => {
      events.abort();
      cancelAnimationFrame(request);
      stage?.dispose();
      canvas.remove();
      root.hidden = true;
      resolve(result);
    };
    on(next, 'click', () => (index === STEPS.length - 1 ? end('play') : show(index + 1)));
    on(back, 'click', () => show(Math.max(0, index - 1)));
    on($('tutorial-skip'), 'click', () => end('close'));
    on(document, 'keydown', (event) => { if ((event as KeyboardEvent).key === 'Escape') end('close'); });
  });
}
