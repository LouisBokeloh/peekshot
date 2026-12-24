import type { Box } from './geometry';

/**
 * Tells players apart by their clothing: a small colour histogram of the torso and the legs.
 * No faces are analysed, and the signatures only live in memory.
 */
export interface Signature { torso: number[]; legs: number[] | null }
export interface Pixels { data: Uint8ClampedArray; width: number; height: number }
export interface Known { id: string; samples: Signature[] }

const HUES = 12;
const GREYS = 5;
const MIN_SCORE = 0.62;
const MIN_MARGIN = 0.05;

function histogram(img: Pixels, box: Box): number[] {
  const bins = new Array<number>(HUES + GREYS).fill(0);
  const add = (bin: number, amount: number) => { bins[bin] = (bins[bin] ?? 0) + amount; };
  const x0 = Math.max(0, Math.floor(box.x * img.width));
  const y0 = Math.max(0, Math.floor(box.y * img.height));
  const x1 = Math.min(img.width, Math.ceil((box.x + box.w) * img.width));
  const y1 = Math.min(img.height, Math.ceil((box.y + box.h) * img.height));
  const step = Math.max(1, Math.floor(Math.min(x1 - x0, y1 - y0) / 24));
  let total = 0;
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const i = (y * img.width + x) * 4;
      const r = img.data[i]! / 255, g = img.data[i + 1]! / 255, b = img.data[i + 2]! / 255;
      const max = Math.max(r, g, b), delta = max - Math.min(r, g, b);
      const sat = max === 0 ? 0 : delta / max;
      // How colourful a pixel is decides softly between the hue and the grey bins.
      const colour = Math.min(1, Math.max(0, (sat - 0.15) / 0.25)) * Math.min(1, max / 0.25);
      if (colour > 0) {
        const sextant = max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
        const hue = (((sextant + 6) % 6) / 6) * HUES;
        const low = Math.floor(hue), part = hue - low;
        add(low % HUES, colour * (1 - part));
        add((low + 1) % HUES, colour * part);
      }
      const grey = max * (GREYS - 1), low = Math.floor(grey), part = grey - low;
      add(HUES + low, (1 - colour) * (1 - part));
      if (part > 0) add(HUES + low + 1, (1 - colour) * part);
      total++;
    }
  }
  return total ? bins.map((v) => v / total) : bins;
}

export function signature(img: Pixels, box: Box): Signature {
  const part = (y: number, h: number): Box => ({ x: box.x + box.w * 0.28, w: box.w * 0.44, y: box.y + box.h * y, h: box.h * h });
  const cutOff = box.y + box.h > 0.98; // the legs are outside the picture
  return { torso: histogram(img, part(0.2, 0.28)), legs: cutOff ? null : histogram(img, part(0.58, 0.28)) };
}

const overlap = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + Math.sqrt(v * (b[i] ?? 0)), 0);

export function similarity(a: Signature, b: Signature): number {
  const torso = overlap(a.torso, b.torso);
  return a.legs && b.legs ? 0.65 * torso + 0.35 * overlap(a.legs, b.legs) : torso;
}

export function scoresFor(sig: Signature, players: Known[]): Map<string, number> {
  return new Map(players.map((p) => [p.id, Math.max(0, ...p.samples.map((s) => similarity(s, sig)))]));
}

/** Null means "not sure": better no name than the wrong one. */
export function decide(scores: Map<string, number>): string | null {
  // With one opponent every person in view is that opponent.
  if (scores.size === 1) return [...scores.keys()][0]!;
  const [best, second] = [...scores].sort((a, b) => b[1] - a[1]);
  if (!best || best[1] < MIN_SCORE || (second && best[1] - second[1] < MIN_MARGIN)) return null;
  return best[0];
}
