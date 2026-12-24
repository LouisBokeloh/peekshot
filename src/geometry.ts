/** Everything here uses normalized coordinates (0..1) of the visible camera view. */
export interface Box { x: number; y: number; w: number; h: number }
export interface Point { x: number; y: number }
export interface Detection { box: Box; score: number; head?: Point }
export type Zone = 'head' | 'body';

/** The part of the video that is visible when it covers the view at the given zoom. */
export function visibleCrop(videoW: number, videoH: number, viewW: number, viewH: number, zoom: number) {
  const scale = Math.max(viewW / videoW, viewH / videoH) * zoom;
  const w = viewW / scale;
  const h = viewH / scale;
  return { x: (videoW - w) / 2, y: (videoH - h) / 2, w, h };
}

export function iou(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
}

/** Which part of a person the aim point hits. `aspect` is view width / height. */
export function hitZone(d: Detection, aim: Point, aspect: number): Zone | null {
  const { box } = d;
  const head = d.head ?? { x: box.x + box.w / 2, y: box.y + box.h * 0.09 };
  // A head is about an eighth of a standing person, but bigger when only the upper body is seen.
  const radius = Math.max(box.h * 0.085, box.w * aspect * 0.13);
  if (Math.hypot((aim.x - head.x) * aspect, aim.y - head.y) <= radius) return 'head';
  const inset = box.w * 0.12; // detector boxes are loose at the sides
  const insideX = aim.x >= box.x + inset && aim.x <= box.x + box.w - inset;
  return insideX && aim.y >= box.y && aim.y <= box.y + box.h ? 'body' : null;
}
