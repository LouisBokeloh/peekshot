import './style.css';
import { createDetector, type Delegate, type Detector, type Model } from './detector';
import { hitZone, visibleCrop, type Detection } from './geometry';
import { decide, scoresFor, signature, type Known, type Pixels, type Signature } from './identity';
import { sound, unlockSound } from './sound';
import { Tracker, type Track } from './tracker';
import { Life } from './life';
import { LightMeter, TOO_DARK, Torch, drawBrighter } from './low-light';
import { OutView } from './out-view';
import { MAX_HP, WEAPONS, type Weapon } from './weapons';
import { playIntro, wordmark } from './intro';
import { runTutorial } from './tutorial';
import { renderWeapons, type WeaponImages } from './weapon-view';

interface Player extends Known { name: string; colour: string; life: Life }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const game = $('game'), video = $<HTMLVideoElement>('camera'), gun = $('gun'), crosshair = $('crosshair');

const COLOURS = ['#ff7a90', '#6fc3ff', '#c8ff4d', '#c9a0ff', '#5fe3c0'];
const UNKNOWN = '#ffffff';
const AIM = { x: 0.5, y: 0.5 };
const ZOOMS = [1, 1.5, 2.5];
/** At most 20 detections per second: enough for aiming, and the phone stays cooler. */
const DETECT_EVERY = 50;
const SCAN_SAMPLES = 12;
const SCAN_EVERY = 350;

const frame = document.createElement('canvas');
const frameCtx = frame.getContext('2d', { alpha: false })!;
// A small copy for reading colours, so the big one can stay on the GPU.
const small = document.createElement('canvas');
const smallCtx = small.getContext('2d', { alpha: false, willReadFrequently: true })!;
// In a dark room the detector gets this brighter version instead.
const lifted = document.createElement('canvas');
const liftedCtx = lifted.getContext('2d', { alpha: false })!;
const meter = new LightMeter();
let torch: Torch | undefined;

let detector: Detector | undefined;
let switching = false;
let tracker = new Tracker();
let players: Player[] = [];
/** The own health. Until phones are connected, only the preview can take it away. */
const me = new Life();
const outView = new OutView();
let zoom = 1;
let weapon: Weapon = WEAPONS[1]!;
const ammo = new Map(WEAPONS.map((w) => [w.id, w.magazine]));
let gunImages = new Map<string, WeaponImages>();
let firing = false;
let nextShot = 0;
let reloadTimer = 0;
let scan: { samples: Signature[]; last: number } | null = null;

// --- Measurements -----------------------------------------------------------
interface Minute { frames: number; inference: number; ms: number }
const stats = { started: 0, shots: 0, hits: 0, unsure: 0, minutes: [] as Minute[] };
const recent: { at: number; took: number }[] = [];

function record(at: number, took: number, sinceLast: number) {
  recent.push({ at, took });
  while (recent.length && at - recent[0]!.at > 3000) recent.shift();
  const minute = (stats.minutes[Math.floor((at - stats.started) / 60000)] ??= { frames: 0, inference: 0, ms: 0 });
  minute.frames++;
  minute.inference += took;
  if (sinceLast < 1000) minute.ms += sinceLast; // leaves out pauses in the background
}
const recentRate = () => {
  const first = recent[0], last = recent.at(-1);
  return first && last && last.at > first.at ? ((recent.length - 1) * 1000) / (last.at - first.at) : 0;
};
const german = (value: number, digits = 1) => value.toFixed(digits).replace('.', ',');
const recentTook = () => (recent.length ? recent.reduce((s, r) => s + r.took, 0) / recent.length : 0);
const perMinute = () => stats.minutes.flatMap((m) => (m && m.ms > 5000 ? [(m.frames * 1000) / m.ms] : []));

function report(): string {
  return [
    'Peekshot Messwerte',
    `Gerät: ${navigator.userAgent}`,
    `Erkennung: ${detector?.model} auf ${detector?.delegate}`,
    `Kamera: ${video.videoWidth}×${video.videoHeight}, Bildschirm: ${innerWidth}×${innerHeight}`,
    `Erkennungen pro Sekunde: ${recentRate().toFixed(1)}, Dauer: ${recentTook().toFixed(0)} ms`,
    `Verlauf je Minute: ${perMinute().map((v) => v.toFixed(1)).join(', ') || 'noch zu kurz'}`,
    `Schüsse: ${stats.shots}, Treffer: ${stats.hits}, davon unklar wer: ${stats.unsure}`,
    `Gescannte Spieler: ${players.length}`,
    `Helligkeit: ${meter.now.mean.toFixed(0)} von 255, verstärkt: ${meter.now.dark ? `${meter.now.gain.toFixed(1)}-fach, neues Bild zählt ${Math.round(meter.now.fresh * 100)} %` : 'nein'}, Taschenlampe: ${torch?.on ? 'an' : torch?.available ? 'aus' : 'nicht verfügbar'}`,
  ].join('\n');
}

// --- Drawing the interface --------------------------------------------------
function el(tag: string, className = '', text = ''): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

let noticeTimer = 0;
function notice(text: string, ms = 2500) {
  $('notice').textContent = text;
  clearTimeout(noticeTimer);
  if (ms) noticeTimer = window.setTimeout(() => ($('notice').textContent = ''), ms);
}

function drawPlayers() {
  $('players').replaceChildren(...players.map((p) => {
    const now = performance.now(), { hp } = p.life, state = p.life.state(now);
    const card = el('div', `player ${state}`);
    card.style.setProperty('--c', p.colour);
    const line = el('p'), bar = el('div'), fill = el('i');
    line.append(el('span', '', p.name), el('span', '', hp ? String(hp) : `raus, ${p.life.secondsLeft(now)}`));
    // While out, the bar fills up again until the player is back.
    fill.style.transform = `scaleX(${hp ? hp / MAX_HP : p.life.waited(now)})`;
    bar.append(fill);
    card.append(line, bar);
    return card;
  }));
}

function drawWeapon() {
  const { held, muzzle } = gunImages.get(weapon.id)!;
  $<HTMLImageElement>('gun-image').src = held;
  $('flash').style.left = `${muzzle.x * 100}%`;
  $('flash').style.top = `${muzzle.y * 100}%`;
  for (const b of $('weapons').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === weapon.id));
  drawAmmo();
}

function drawAmmo() {
  const left = ammo.get(weapon.id)!;
  $('ammo').textContent = reloadTimer ? '…' : String(left);
  $('ammo-max').textContent = ` / ${weapon.magazine}`;
  $('reload').classList.toggle('low', left <= weapon.magazine * 0.2);
}

const tagNodes = new Map<number, HTMLElement>();
function drawTags(tracks: Track[]) {
  const alive = new Set(tracks.map((t) => t.id));
  for (const [id, node] of tagNodes) if (!alive.has(id)) { node.remove(); tagNodes.delete(id); }
  for (const track of tracks) {
    let node = tagNodes.get(track.id);
    if (!node) {
      node = el('div', 'tag');
      node.append(el('span'));
      tagNodes.set(track.id, node);
      $('tags').append(node);
    }
    const player = who(track), { box } = track.detection;
    node.style.setProperty('--c', player?.colour ?? UNKNOWN);
    node.style.transform = `translate(${box.x * innerWidth}px, ${box.y * innerHeight}px)`;
    node.style.width = `${box.w * innerWidth}px`;
    node.style.height = `${box.h * innerHeight}px`;
    // Keeps the name readable below the bar at the top.
    const top = box.y * innerHeight;
    node.classList.toggle('inside', top < 100);
    node.style.setProperty('--label', `${74 - top}px`);
    const now = performance.now(), state = player?.life.state(now);
    node.classList.toggle('gone', state === 'out');
    node.firstElementChild!.textContent = !player ? (players.length ? 'Wer ist das?' : 'Person erkannt')
      : state === 'out' ? `${player.name} ist raus, noch ${player.life.secondsLeft(now)}`
        : state === 'shield' ? `${player.name} ist geschützt` : player.name;
  }
}

function float(text: string, label: string, kind = '') {
  const node = el('div', `float ${kind}`, text);
  node.append(el('small', '', label));
  node.addEventListener('animationend', () => node.remove());
  $('floats').replaceChildren(node);
}

// --- Seeing -----------------------------------------------------------------
const who = (track: Track) => players.find((p) => p.id === decide(track.scores));

function aimedTrack(): { track: Track; zone: 'head' | 'body' } | null {
  const now = performance.now();
  // Where people overlap, the bigger one stands in front.
  const near = [...tracker.tracks].sort((a, b) => b.detection.box.h - a.detection.box.h);
  for (const track of near) {
    if (now - track.seen > tracker.keep) continue;
    const zone = hitZone(track.detection, AIM, innerWidth / innerHeight);
    if (zone) return { track, zone };
  }
  return null;
}

let lastDetect = 0;
let lastVideoTime = -1;
let failures = 0;
let everSeen = false;
let blindHint = false;
function look(now: number) {
  if (!detector || switching || document.hidden || !video.videoWidth) return;
  if (now - lastDetect < DETECT_EVERY || video.currentTime === lastVideoTime) return;
  const sinceLast = now - lastDetect;
  lastDetect = now;
  lastVideoTime = video.currentTime;

  // The detector sees exactly what the player sees. Zooming in therefore also helps it at a distance.
  const crop = visibleCrop(video.videoWidth, video.videoHeight, innerWidth, innerHeight, zoom);
  const width = 640, height = Math.round((640 * innerHeight) / innerWidth);
  if (frame.width !== width || frame.height !== height) {
    frame.width = width;
    frame.height = height;
    small.width = width / 2;
    small.height = Math.round(height / 2);
    lifted.width = width;
    lifted.height = height;
  }
  const light = meter.measure(video, crop);
  // Drawn half transparent over the frames before, this averages them and the noise fades.
  frameCtx.globalAlpha = light.fresh;
  frameCtx.drawImage(video, crop.x, crop.y, crop.w, crop.h, 0, 0, width, height);
  if (light.dark) drawBrighter(liftedCtx, frame, light.gain);
  adviseLight(now);

  let found: Detection[];
  const start = performance.now();
  try {
    found = detector.detect(light.dark ? lifted : frame, start);
    failures = 0;
  } catch (error) {
    console.error(error);
    if (++failures === 5) void switchDetector(detector.model, 'CPU');
    return;
  }
  record(now, performance.now() - start, sinceLast);

  let pixels: Pixels | undefined;
  if (found.length && (players.length > 1 || scan)) {
    // Always brought to the same brightness, so a scan made in good light still fits in the dark.
    drawBrighter(smallCtx, frame, light.gain);
    pixels = smallCtx.getImageData(0, 0, small.width, small.height);
  }
  if (found.length) everSeen = true;
  else if (!everSeen && !blindHint && now - stats.started > 12000 && detector.delegate === 'GPU') {
    // A broken GPU driver reports no error, it just never finds anyone.
    blindHint = true;
    notice('Steht jemand im Bild und wird nicht erkannt? Stell oben links auf Prozessor um.', 9000);
  }
  const tracks = tracker.update(found, performance.now(), (d) =>
    pixels && players.length > 1 ? scoresFor(signature(pixels, d.box), players) : new Map(players.map((p) => [p.id, 1])));
  drawTags(tracks);
  const aimed = aimedTrack();
  // Red only means one thing: this shot would count.
  const target = aimed && who(aimed.track);
  crosshair.classList.toggle('on', !!aimed && (!target || target.life.state(performance.now()) === 'alive'));
  if (scan) collect(aimed?.track, pixels, now);
}

let darkSince = 0;
let advised = false;
/** Says once what helps when it stays dark, and brightens the view of the player as well. */
function adviseLight(now: number) {
  const { dark, mean, gain } = meter.now;
  video.style.setProperty('--lift', dark ? Math.min(2, 1 + (gain - 1) * 0.4).toFixed(1) : '1');
  if (!dark) { darkSince = 0; return; }
  darkSince ||= now;
  if (advised || scan || torch?.on || now - darkSince < 2500) return;
  if (mean >= TOO_DARK && !torch?.available) return;
  advised = true;
  notice(torch?.available ? 'Ziemlich dunkel hier. Mit der Taschenlampe triffst du besser.' : 'Hier ist es zu dunkel. Mach eine Lampe an, sonst werden Spieler übersehen.', 6000);
}

async function switchTorch(on: boolean) {
  if (!torch) return;
  if (!await torch.set(on)) notice('Die Taschenlampe geht in diesem Browser nicht.');
  $('torch').setAttribute('aria-pressed', String(torch.on));
}

let countdowns = '';
/** Moves everything on that depends on time alone. */
function tick(now: number) {
  for (const p of players) p.life.update(now);
  me.update(now);
  outView.update(me, now, { name: players[0]?.name ?? 'Spieler 1', colour: players[0]?.colour ?? COLOURS[0]! });
  const next = players.map((p) => `${p.life.state(now)}${p.life.secondsLeft(now)}`).join();
  if (next !== countdowns) { countdowns = next; drawPlayers(); }
}

function loop() {
  const now = performance.now();
  look(now);
  tick(now);
  if (firing && weapon.auto) shoot();
  requestAnimationFrame(loop);
}

// --- Shooting ---------------------------------------------------------------
function shoot() {
  const now = performance.now();
  if (now < nextShot || reloadTimer || game.dataset.screen !== 'play' || me.state(now) === 'out') return;
  const left = ammo.get(weapon.id)!;
  if (left === 0) { sound.empty(); reload(); return; }
  nextShot = now + weapon.delay;
  ammo.set(weapon.id, left - 1);
  stats.shots++;
  drawAmmo();
  sound.shot(weapon.pitch);
  navigator.vibrate?.(18);
  gun.classList.remove('kick');
  void gun.offsetWidth; // restarts the animation
  gun.classList.add('kick');

  const aimed = aimedTrack();
  if (!aimed) return;
  stats.hits++;
  const damage = weapon[aimed.zone], label = aimed.zone === 'head' ? 'Kopftreffer' : 'Treffer';
  const player = who(aimed.track);
  if (!player) {
    if (players.length) { stats.unsure++; float('Treffer', 'aber wer?', 'unsure'); } else float(`+${damage}`, label, aimed.zone);
    sound.hit();
    return;
  }
  const result = player.life.hit(damage, now);
  if (result === 'ignored') return;
  if (result === 'hit') {
    float(`+${damage}`, label, aimed.zone);
    sound[aimed.zone === 'head' ? 'head' : 'hit']();
  } else {
    float('Raus!', player.name, 'out');
    sound.out();
    navigator.vibrate?.([40, 40, 80]);
  }
  drawPlayers();
}

function stopReload() {
  clearTimeout(reloadTimer);
  reloadTimer = 0;
  gun.classList.remove('reloading');
}

function reload() {
  if (reloadTimer || ammo.get(weapon.id) === weapon.magazine) return;
  gun.classList.add('reloading');
  const { id, magazine } = weapon;
  reloadTimer = window.setTimeout(() => {
    ammo.set(id, magazine);
    stopReload();
    drawAmmo();
  }, weapon.reload);
  drawAmmo();
}

// --- Scanning a player ------------------------------------------------------
function startScan() {
  if (players.length >= COLOURS.length) { notice('Mehr als fünf Spieler gehen im Prototyp nicht.'); return; }
  scan = { samples: [], last: 0 };
  $('ring').style.setProperty('--p', '0');
  game.dataset.screen = 'scan';
  $('scan-text').textContent = 'Ziel auf die Person. Man sollte sie ganz sehen.';
}

function collect(track: Track | undefined, pixels: Pixels | undefined, now: number) {
  if (!scan) return;
  if (!track || !pixels) {
    $('scan-text').textContent = scan.samples.length ? 'Bleib auf der Person.' : 'Ziel auf die Person. Man sollte sie ganz sehen.';
    return;
  }
  if (now - scan.last < SCAN_EVERY) return;
  scan.last = now;
  scan.samples.push(signature(pixels, track.detection.box));
  $('scan-text').textContent = 'Gut so. Jetzt einmal langsam im Kreis drehen.';
  $('ring').style.setProperty('--p', String((scan.samples.length / SCAN_SAMPLES) * 100));
  if (scan.samples.length < SCAN_SAMPLES) return;
  const index = players.length;
  players.push({ id: `p${index + 1}`, name: `Spieler ${index + 1}`, colour: COLOURS[index]!, life: new Life(), samples: scan.samples });
  tracker = new Tracker();
  sound.scanned();
  endScan();
  notice(`Spieler ${index + 1} ist gemerkt.`);
}

function endScan() {
  scan = null;
  game.dataset.screen = 'play';
  drawPlayers();
}

// --- Measurement panel ------------------------------------------------------
let panelTimer = 0;
function drawPanel() {
  const minutes = perMinute();
  const values: [string, string][] = [
    ['Pro Sekunde', german(recentRate())],
    ['Dauer', `${recentTook().toFixed(0)} ms`],
    ['Erste → letzte Min.', minutes.length ? `${minutes[0]!.toFixed(0)} → ${minutes.at(-1)!.toFixed(0)}` : 'läuft noch'],
    ['Treffer', `${stats.hits} von ${stats.shots}`],
    ['Unklar wer', String(stats.unsure)],
    [meter.now.dark ? 'Licht, verstärkt' : 'Licht', `${Math.round((meter.now.mean / 255) * 100)} %`],
  ];
  $('metrics').replaceChildren(...values.map(([name, value]) => {
    const row = el('div');
    row.append(el('dt', '', name), el('dd', '', value));
    return row;
  }));
  for (const b of document.querySelectorAll<HTMLButtonElement>('#panel fieldset button')) {
    b.disabled = switching;
    b.setAttribute('aria-pressed', String(b.dataset.model === detector?.model || b.dataset.delegate === detector?.delegate));
  }
}

function panelStatus(text: string, error = false) {
  $('panel-status').textContent = text;
  $('panel-status').classList.toggle('error', error);
}

async function switchDetector(model: Model, delegate: Delegate) {
  if (switching) return;
  switching = true;
  panelStatus('Wird umgestellt …');
  drawPanel();
  try {
    const next = await createDetector(model, delegate);
    detector?.close();
    detector = next;
    tracker = new Tracker();
    failures = 0;
    recent.length = 0;
    stats.minutes = [];
    stats.started = performance.now();
    panelStatus(next.delegate === delegate ? '' : 'Der Grafikchip geht hier nicht, der Prozessor übernimmt.');
  } catch (error) {
    console.error(error);
    panelStatus('Das Umstellen hat nicht geklappt. Es bleibt bei der bisherigen Einstellung.', true);
  }
  switching = false;
  drawPanel();
}

// --- Start ------------------------------------------------------------------
function cameraError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError') return 'Ohne Kamera geht es nicht. Erlaube sie in den Browser-Einstellungen und tipp nochmal.';
  if (name === 'NotFoundError') return 'Hier wurde keine Kamera gefunden.';
  if (name === 'NotReadableError') return 'Eine andere App benutzt gerade die Kamera. Schließ sie und tipp nochmal.';
  if (!navigator.mediaDevices) return 'Dieser Browser gibt die Kamera nicht frei. Öffne den Link in Safari oder Chrome.';
  return 'Das Starten hat nicht geklappt. Prüfe die Verbindung und tipp nochmal.';
}

async function start() {
  const button = $<HTMLButtonElement>('go'), status = $('start-status');
  unlockSound();
  button.disabled = true;
  status.className = '';
  status.textContent = 'Kamera wird geöffnet …';
  try {
    if (!video.srcObject) {
      video.srcObject = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      });
    }
    await video.play();
    torch = new Torch((video.srcObject as MediaStream).getVideoTracks()[0]!);
    $('torch').hidden = !torch.available;
    status.textContent = 'Erkennung wird geladen, beim ersten Mal etwa 20 MB …';
    detector = await createDetector('pose', 'GPU');
    stats.started = performance.now();
    game.dataset.screen = 'play';
    void keepAwake();
    // Android can go fullscreen and lock landscape, the iPhone can do neither in the browser.
    document.documentElement.requestFullscreen?.()
      .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
      .catch(() => undefined);
    notice('Ziel auf jemanden und schieß. Ab zwei Gegnern erst alle scannen.', 6000);
    requestAnimationFrame(loop);
  } catch (error) {
    console.error(error);
    status.className = 'error';
    status.textContent = cameraError(error);
    button.disabled = false;
  }
}

async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* not vital */ }
}

const SEEN = 'peekshot.tutorial-seen';
// Private windows can refuse storage. Then the tutorial simply shows again.
const tutorialSeen = () => { try { return !!localStorage.getItem(SEEN); } catch { return false; } };
const rememberTutorial = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* see above */ } };

async function tutorial() {
  const end = await runTutorial(gunImages.get('rifle')!.held);
  rememberTutorial();
  $('go').focus({ preventScroll: true });
  if (end === 'play') await start();
}

function setup() {
  $('title').innerHTML = wordmark();
  gunImages = renderWeapons(WEAPONS);
  $('weapons').replaceChildren(...WEAPONS.map((w) => {
    const button = el('button', 'weapon'), image = document.createElement('img');
    button.dataset.id = w.id;
    image.src = gunImages.get(w.id)!.side;
    image.alt = '';
    button.append(image, el('span', '', w.name));
    button.addEventListener('click', () => { stopReload(); weapon = w; drawWeapon(); });
    return button;
  }));
  drawWeapon();

  $('go').addEventListener('click', () => void start());
  $('how').addEventListener('click', () => void tutorial());
  const fire = $('fire');
  fire.addEventListener('pointerdown', (event) => {
    fire.setPointerCapture(event.pointerId);
    fire.classList.add('pressed');
    firing = true;
    shoot();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    fire.addEventListener(type, () => { firing = false; fire.classList.remove('pressed'); });
  }
  $('reload').addEventListener('click', reload);
  $('zoom').addEventListener('click', () => {
    zoom = ZOOMS[(ZOOMS.indexOf(zoom) + 1) % ZOOMS.length]!;
    video.style.transform = `scale(${zoom})`;
    $('zoom').textContent = `${String(zoom).replace('.', ',')}×`;
  });
  $('torch').addEventListener('click', () => void switchTorch(!torch?.on));
  $('scan').addEventListener('click', startScan);
  $('scan-cancel').addEventListener('click', endScan);

  $('menu').addEventListener('click', () => {
    $('panel').hidden = false;
    panelStatus('');
    drawPanel();
    panelTimer = window.setInterval(drawPanel, 1000);
  });
  $('panel-close').addEventListener('click', () => { $('panel').hidden = true; clearInterval(panelTimer); });
  $('panel').addEventListener('click', (event) => {
    const { model, delegate } = (event.target as HTMLElement).dataset;
    if (detector && (model || delegate)) {
      // The person model silently finds nobody on some real GPUs, so choosing it starts on the CPU.
      const fallback = model === 'person' ? 'CPU' : model === 'pose' ? 'GPU' : detector.delegate;
      void switchDetector((model as Model) ?? detector.model, (delegate as Delegate) ?? fallback);
    }
  });
  $('copy').addEventListener('click', () => {
    navigator.clipboard.writeText(report()).then(
      () => panelStatus('Kopiert. Füg sie im Chat ein.'),
      () => panelStatus('Kopieren ging nicht. Mach stattdessen einen Screenshot.', true),
    );
  });
  $('preview-out').addEventListener('click', () => {
    $('panel').hidden = true;
    clearInterval(panelTimer);
    me.hit(MAX_HP, performance.now());
  });
  $('reset').addEventListener('click', () => {
    players = [];
    tracker = new Tracker();
    drawPlayers();
    panelStatus('Alle gescannten Spieler sind gelöscht.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { firing = false; return; }
    if (game.dataset.screen !== 'start') {
      void keepAwake();
      void video.play();
      if (torch?.on) void switchTorch(true); // the phone turns it off in the background
    }
  });
  document.addEventListener('contextmenu', (event) => event.preventDefault());
}

setup();
void playIntro($('intro'), !tutorialSeen()).then(() => { if (!tutorialSeen()) void tutorial(); });
