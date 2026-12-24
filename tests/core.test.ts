import { describe, expect, it } from 'vitest';
import { hitZone, iou, visibleCrop } from '../src/geometry';
import { decide, scoresFor, signature, type Pixels } from '../src/identity';
import { Tracker } from '../src/tracker';

const box = { x: 0.4, y: 0.1, w: 0.2, h: 0.8 };

/** A person as two blocks of colour, with some noise like a real camera. */
function person(top: number[], legs: number[], light = 1): Pixels {
  const width = 100, height = 100, data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const colour = Math.floor(i / width) < 55 ? top : legs;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = colour[c]! * light + ((i * 7 + c * 3) % 13) - 6;
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

describe('aiming', () => {
  it('tells head, body and miss apart', () => {
    const d = { box, score: 1 };
    expect(hitZone(d, { x: 0.5, y: 0.17 }, 16 / 9)).toBe('head');
    expect(hitZone(d, { x: 0.5, y: 0.5 }, 16 / 9)).toBe('body');
    expect(hitZone(d, { x: 0.7, y: 0.5 }, 16 / 9)).toBeNull();
    expect(hitZone(d, { x: 0.5, y: 0.95 }, 16 / 9)).toBeNull();
  });

  it('crops the video to what the screen shows', () => {
    expect(visibleCrop(1280, 720, 1280, 720, 2)).toEqual({ x: 320, y: 180, w: 640, h: 360 });
    const wide = visibleCrop(1280, 720, 844, 390, 1);
    expect(wide.w).toBeCloseTo(1280);
    expect(wide.w / wide.h).toBeCloseTo(844 / 390);
  });
});

describe('telling players apart', () => {
  const red = person([190, 30, 40], [30, 40, 90]);
  const green = person([40, 150, 60], [25, 25, 28]);
  const players = [
    { id: 'red', samples: [signature(red, box)] },
    { id: 'green', samples: [signature(green, box)] },
  ];

  it('finds the right player, also in dimmer light', () => {
    expect(decide(scoresFor(signature(person([190, 30, 40], [30, 40, 90], 0.7), box), players))).toBe('red');
    expect(decide(scoresFor(signature(person([40, 150, 60], [25, 25, 28], 0.7), box), players))).toBe('green');
  });

  it('is not sure when two players wear the same', () => {
    const twins = [players[0]!, { ...players[0]!, id: 'twin' }];
    expect(decide(scoresFor(signature(red, box), twins))).toBeNull();
  });

  it('is not sure about a stranger', () => {
    expect(decide(scoresFor(signature(person([240, 220, 40], [240, 240, 240]), box), players))).toBeNull();
  });

  it('needs no comparison with a single opponent', () => {
    expect(decide(new Map([['only', 0]]))).toBe('only');
    expect(decide(new Map())).toBeNull();
  });
});

describe('tracker', () => {
  it('keeps the same person and forgets people who left', () => {
    const tracker = new Tracker();
    const none = () => new Map<string, number>();
    const id = tracker.update([{ box, score: 1 }], 0, none)[0]!.id;
    const moved = { ...box, x: 0.43 };
    expect(iou(box, moved)).toBeGreaterThan(0.25);
    expect(tracker.update([{ box: moved, score: 1 }], 50, none).map((t) => t.id)).toEqual([id]);
    expect(tracker.update([], 200, none)).toHaveLength(1);
    expect(tracker.update([], 900, none)).toHaveLength(0);
  });
});
