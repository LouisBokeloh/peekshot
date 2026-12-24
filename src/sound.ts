let ctx: AudioContext | undefined;

/** Must be called from a tap, browsers block sound otherwise. */
export function unlockSound() {
  ctx ??= new AudioContext();
  void ctx.resume();
}

function tone(from: number, to: number, seconds: number, volume: number, type: OscillatorType, delay = 0) {
  if (!ctx) return;
  const at = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + seconds);
}

export const sound = {
  shot: (pitch: number) => {
    tone(pitch * 3, pitch / 4, 0.14, 0.25, 'sawtooth');
    tone(pitch, 40, 0.18, 0.3, 'square');
  },
  hit: () => tone(1300, 900, 0.07, 0.25, 'triangle', 0.02),
  head: () => {
    tone(1800, 1500, 0.08, 0.3, 'triangle', 0.02);
    tone(2400, 2000, 0.1, 0.25, 'triangle', 0.09);
  },
  out: () => [660, 880, 1320].forEach((f, i) => tone(f, f, 0.16, 0.25, 'triangle', 0.08 * i)),
  tick: (urgent: boolean) => tone(urgent ? 880 : 560, urgent ? 880 : 560, 0.08, 0.2, 'sine'),
  died: () => {
    tone(420, 60, 0.7, 0.35, 'sawtooth');
    tone(210, 40, 0.9, 0.3, 'square', 0.08);
  },
  back: () => [440, 660, 990].forEach((f, i) => tone(f, f, 0.14, 0.25, 'triangle', 0.07 * i)),
  draw: () => { tone(300, 520, 0.06, 0.12, 'square'); tone(900, 700, 0.04, 0.12, 'square', 0.12); },
  sight: () => { tone(1500, 1100, 0.03, 0.1, 'triangle'); tone(1900, 1500, 0.03, 0.08, 'triangle', 0.06); },
  /** Magazine out, magazine in, rack. Timed like the animation. */
  reload: (seconds: number) => {
    tone(420, 200, 0.06, 0.18, 'square', seconds * 0.16);
    tone(180, 360, 0.07, 0.22, 'square', seconds * 0.66);
    tone(760, 480, 0.05, 0.2, 'square', seconds * 0.78);
    tone(520, 860, 0.05, 0.2, 'square', seconds * 0.86);
  },
  empty: () => tone(200, 150, 0.05, 0.2, 'square'),
  scanned: () => {
    tone(700, 700, 0.09, 0.2, 'sine');
    tone(1050, 1050, 0.14, 0.2, 'sine', 0.1);
  },
};
