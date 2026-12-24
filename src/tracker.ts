import { iou, type Detection } from './geometry';

export interface Track { id: number; detection: Detection; seen: number; scores: Map<string, number> }

/** People stay this long after they were last seen. On slow phones longer, so they do not flicker. */
const KEEP_MS = 300;
const KEEP_MAX_MS = 800;
const SMOOTH = 0.3;

/** Follows people between frames, so one bad frame changes neither the box nor the name. */
export class Tracker {
  tracks: Track[] = [];
  /** How old a sighting may be right now. */
  keep = KEEP_MS;
  private next = 1;
  private last = 0;

  update(detections: Detection[], now: number, score: (d: Detection) => Map<string, number>): Track[] {
    if (this.last) this.keep = Math.min(KEEP_MAX_MS, Math.max(KEEP_MS, (now - this.last) * 1.6));
    this.last = now;
    const free = new Set(this.tracks);
    for (const detection of detections) {
      let match: Track | undefined;
      let best = 0.25;
      for (const track of free) {
        const o = iou(track.detection.box, detection.box);
        if (o > best) { best = o; match = track; }
      }
      const fresh = score(detection);
      if (match) {
        free.delete(match);
        for (const [id, value] of fresh) {
          const old = match.scores.get(id);
          fresh.set(id, old === undefined ? value : old + (value - old) * SMOOTH);
        }
        Object.assign(match, { detection, seen: now, scores: fresh });
      } else {
        this.tracks.push({ id: this.next++, detection, seen: now, scores: fresh });
      }
    }
    this.tracks = this.tracks.filter((t) => now - t.seen <= this.keep);
    return this.tracks;
  }
}
