import * as THREE from 'three';
import { Figure, LIME, ROSE, buildRoom, freeScene, glow, mesh, stretch } from './scene3d';
import { ease } from './tutorial-steps';

/** The cuts of the film in seconds. */
export const CUT = { hunt: 1.45, lock: 2, fire: 2.45, impact: 3.45 };

const SHARDS = 90;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * Someone peeks over the sofa, gets targeted, and a shot crosses the room in slow motion.
 * At the impact the room gives way to a burst of shards behind the logo.
 */
export class Film {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  private readonly room = new THREE.Group();
  private readonly me = new Figure(LIME, 0x313b5e, 0x2a2230);
  private readonly rival = new Figure(ROSE, 0xe8ecfb, 0x6b4630);
  private readonly bolt = new THREE.Group();
  private readonly trail = mesh(new THREE.CylinderGeometry(0.004, 0.03, 1, 10), glow(LIME, 0.55));
  private readonly light = new THREE.PointLight(LIME, 0, 5, 1.6);
  private readonly rings: THREE.Mesh[] = [];
  private readonly shards = new THREE.InstancedMesh(
    new THREE.TetrahedronGeometry(0.13), new THREE.MeshStandardMaterial({ roughness: 0.4, flatShading: true }), SHARDS);
  private readonly flights: { way: THREE.Vector3; speed: number; spin: THREE.Vector3; size: number }[] = [];

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.shadowMap.enabled = true;
    // Evening light: the lamp comes from the side and the shot itself lights up the room.
    const lamp = new THREE.DirectionalLight(0xffe2c4, 2.1);
    lamp.position.set(-3, 5, 3.5);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.normalBias = 0.03;
    Object.assign(lamp.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
    this.scene.add(new THREE.HemisphereLight(0xb9c8ff, 0x2c2a55, 1.15), lamp, this.light);

    this.me.root.position.set(-1.45, 0, 1.7);
    this.rival.root.position.set(1.2, 0, -2.4);
    this.me.face(this.rival.root.position);
    this.bolt.add(
      mesh(new THREE.CapsuleGeometry(0.024, 0.24, 12, 32), glow(0xffffff)),
      mesh(new THREE.CapsuleGeometry(0.046, 0.32, 12, 32), glow(LIME, 0.4)),
    );
    for (let i = 0; i < 4; i++) {
      const ring = mesh(new THREE.TorusGeometry(0.1, 0.005, 8, 72), glow(LIME, 0.6));
      this.rings.push(ring);
      this.room.add(ring);
    }
    this.room.add(buildRoom(), this.me.root, this.rival.root, this.bolt, this.trail);

    const colours = [LIME, LIME, 0xffffff, ROSE, 0x7f91da].map((c) => new THREE.Color(c));
    for (let i = 0; i < SHARDS; i++) {
      // Evenly spread directions (golden angle), so the burst has no holes.
      const height = 1 - (2 * (i + 0.5)) / SHARDS, round = i * 2.39996, wide = Math.sqrt(1 - height * height);
      this.flights.push({
        way: v(Math.cos(round) * wide * 1.5, height, Math.sin(round) * wide),
        speed: 2.2 + ((i * 7) % 11) * 0.32, spin: v(i % 5, (i * 3) % 7, (i * 2) % 4), size: 0.5 + ((i * 5) % 9) * 0.14,
      });
      this.shards.setColorAt(i, colours[i % colours.length]!);
    }
    this.scene.add(this.room, this.shards);
  }

  draw(t: number) {
    const { renderer, camera } = this;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, ratio = Math.min(devicePixelRatio, 2);
    if (this.canvas.width !== Math.floor(w * ratio) || this.canvas.height !== Math.floor(h * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
    }
    const burst = t >= CUT.impact;
    this.room.visible = !burst;
    this.shards.visible = burst;

    if (burst) this.burst(t - CUT.impact);
    else if (t < CUT.fire) this.peek(t);
    else this.fly((t - CUT.fire) / (CUT.impact - CUT.fire));
    camera.updateProjectionMatrix();
    renderer.render(this.scene, camera);
  }

  /** Close-up: first the hair, then two eyes that check left and right. */
  private peek(t: number) {
    this.bolt.visible = this.trail.visible = false;
    for (const ring of this.rings) ring.visible = false;
    this.light.intensity = 0;
    const up = ease(t, 0.15, 0.55) * 0.75 + ease(t, 1.35, 1.6) * 0.25;
    this.rival.pose(null, 1.06 - up * 0.4);
    this.rival.root.rotation.y = Math.PI - 0.06 + (ease(t, 0.6, 0.75) - ease(t, 0.98, 1.13) * 2 + ease(t, 1.4, 1.55)) * 0.32;
    const side = ease(t, 0.55, 0.68) - ease(t, 0.95, 1.08) * 2 + ease(t, 1.38, 1.5);
    const blink = Math.max(0, 1 - Math.abs(t - 1.42) / 0.08);
    // Caught: the eyes go wide once the crosshair has locked on.
    this.rival.look(-side, 1 + ease(t, CUT.lock, CUT.lock + 0.09) * 0.4, blink);
    this.rival.lean(0);
    const zoom = ease(t, CUT.lock - 0.08, CUT.lock + 0.14);
    const shake = Math.max(0, 1 - Math.abs(t - CUT.lock - 0.12) / 0.14) * 0.012;
    // A wide screen shows much of the sofa, so the lens is longer there.
    this.camera.fov = (31 - t * 1.6 - zoom * 9) * (this.camera.aspect > 1 ? 0.66 : 1);
    this.camera.position.set(0.85 + t * 0.09 + Math.sin(t * 90) * shake, 1.3 + Math.cos(t * 77) * shake, 0.95);
    this.camera.lookAt(1.2, 1.03 + zoom * 0.05, -2.3);
  }

  /** The camera chases the shot over the shoulder of the player, who has just fired. */
  private fly(u: number) {
    const from = this.me.root.localToWorld(v(0, 1.47, -0.62)), to = v(1.2, 1.16, -2.4);
    // Fast out of the phone, slow motion in the middle, fast at the end.
    const p = 0.34 * ease(u, 0, 0.16) + 0.3 * u + 0.36 * ease(u, 0.7, 1);
    const at = from.clone().lerp(to, p), tail = from.clone().lerp(to, Math.max(0, p - 0.3));
    this.bolt.visible = this.trail.visible = true;
    this.bolt.position.copy(at);
    this.bolt.quaternion.setFromUnitVectors(v(0, 1, 0), to.clone().sub(from).normalize());
    this.bolt.scale.setScalar(1 + Math.sin(u * 60) * 0.08);
    stretch(this.trail, tail, at);
    this.light.position.copy(at);
    this.light.intensity = 7;
    // Pressure rings stay behind in the air and widen.
    this.rings.forEach((ring, i) => {
      const born = 0.06 + i * 0.17, age = p - born;
      ring.visible = age > 0 && age < 0.3;
      ring.position.copy(from).lerp(to, born);
      ring.lookAt(to);
      ring.scale.setScalar(0.6 + age * 9);
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.6 - age * 2);
    });
    this.me.lean(Math.sin(Math.min(1, u * 5) * Math.PI) * 0.16);

    // The target sees it coming and drops behind the sofa at the last moment.
    this.rival.face(this.me.root.position);
    this.rival.look(0, 1.45);
    this.rival.pose(null, 0.6 + ease(u, 0.62, 0.86) * 0.46);

    const back = from.clone().lerp(to, Math.min(p, 0.86) - 0.27 + ease(u, 0.1, 0.6) * 0.08);
    const swing = 0.42 - ease(u, 0.1, 0.9) * 0.75;
    this.camera.position.copy(back).add(v(swing, 0.3 - u * 0.12, swing * 0.7));
    this.camera.fov = 48 - u * 8;
    this.camera.lookAt(at.lerp(to, 0.35));
    this.camera.rotateZ(Math.sin(u * Math.PI) * -0.09);
  }

  private burst(t: number) {
    // Explodes fast and then almost hangs in the air.
    const way = 1 - Math.exp(-t * 3.6) + t * 0.1;
    const piece = new THREE.Object3D();
    this.flights.forEach((f, i) => {
      piece.position.copy(f.way).multiplyScalar(way * f.speed);
      piece.position.y -= t * t * 0.12;
      piece.rotation.set(f.spin.x + way * 5, f.spin.y + way * 4 + t * 0.6, f.spin.z);
      piece.scale.setScalar(f.size);
      piece.updateMatrix();
      this.shards.setMatrixAt(i, piece.matrix);
    });
    this.shards.instanceMatrix.needsUpdate = true;
    this.light.position.set(0, 0, 2);
    this.light.intensity = 30 * Math.exp(-t * 5);
    this.camera.fov = 40;
    this.camera.position.set(0, 0, 8.4 - t * 0.35);
    this.camera.rotation.set(0, 0, 0);
  }

  dispose() {
    freeScene(this.scene, this.renderer);
  }
}
