/**
 * Helps the detector in dark rooms. Measured with darkened test pictures: brightening alone mostly brightens
 * the noise. Averaging about five frames first and then brightening keeps finding people at a third of the
 * light or less. A lower detection threshold was tried too and rejected, it sees people where there are none.
 */

/** Average brightness 0..255. Two limits, so it does not flip back and forth in between. */
const DARK = 90;
const BRIGHT_AGAIN = 104;
/** Below this even the help is not reliable any more. */
export const TOO_DARK = 30;
const WANTED = 110;
const MAX_GAIN = 5;

export interface Exposure {
  mean: number;
  dark: boolean;
  /** Share of the newest frame in the average, 1 means no averaging. */
  fresh: number;
  /** How much brighter the picture is made. */
  gain: number;
}

/** `motion` is the average change of a pixel between two frames, compared to the brightness. */
export function planExposure(mean: number, motion: number, wasDark: boolean): Exposure {
  const dark = mean < (wasDark ? BRIGHT_AGAIN : DARK);
  // Averaging smears whatever moves, so a moving phone relies more on the newest frame.
  const moving = Math.min(1, Math.max(0, (motion - 0.22) / 0.4));
  return { mean, dark, fresh: dark ? 0.35 + moving * 0.55 : 1, gain: gainFor(mean) };
}

export const gainFor = (mean: number) => Math.min(MAX_GAIN, Math.max(1, WANTED / Math.max(1, mean)));

/** Adds the picture to itself until it is `gain` times as bright. Works in Safari, unlike canvas filters. */
export function drawBrighter(ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, gain: number) {
  const { width, height } = ctx.canvas;
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(source, 0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  for (let rest = gain - 1; rest > 0.02; rest--) {
    ctx.globalAlpha = Math.min(1, rest);
    ctx.drawImage(source, 0, 0, width, height);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

const TINY_W = 32, TINY_H = 16;

/** Measures brightness and motion on a tiny copy of the picture. */
export class LightMeter {
  now: Exposure = { mean: 255, dark: false, fresh: 1, gain: 1 };
  private readonly ctx: CanvasRenderingContext2D;
  private before: Float32Array | undefined;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = TINY_W;
    canvas.height = TINY_H;
    this.ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
    // Averages many pixels into one, otherwise noise looks like motion.
    this.ctx.imageSmoothingQuality = 'high';
  }

  measure(video: HTMLVideoElement, crop: { x: number; y: number; w: number; h: number }): Exposure {
    this.ctx.drawImage(video, crop.x, crop.y, crop.w, crop.h, 0, 0, TINY_W, TINY_H);
    const { data } = this.ctx.getImageData(0, 0, TINY_W, TINY_H);
    const grey = new Float32Array(TINY_W * TINY_H);
    let sum = 0, change = 0;
    for (let i = 0; i < grey.length; i++) {
      const value = (data[i * 4]! + data[i * 4 + 1]! + data[i * 4 + 2]!) / 3;
      grey[i] = value;
      sum += value;
      change += Math.abs(value - (this.before?.[i] ?? value));
    }
    this.before = grey;
    this.now = planExposure(sum / grey.length, change / Math.max(1, sum), this.now.dark);
    return this.now;
  }
}

/** The torch of the phone. Safari reports its state wrongly, so it is remembered here. */
export class Torch {
  on = false;
  constructor(private readonly track: MediaStreamTrack) {}

  get available(): boolean {
    return !!(this.track.getCapabilities?.() as { torch?: boolean } | undefined)?.torch;
  }

  async set(on: boolean): Promise<boolean> {
    try {
      await this.track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
      this.on = on;
      return true;
    } catch (error) {
      console.warn('The torch did not switch', error);
      return false;
    }
  }
}
