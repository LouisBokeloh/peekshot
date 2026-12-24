import { FilesetResolver, ObjectDetector, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Detection } from './geometry';

export type Model = 'person' | 'pose';
export type Delegate = 'GPU' | 'CPU';
export interface Detector {
  model: Model;
  delegate: Delegate;
  detect(frame: HTMLCanvasElement, now: number): Detection[];
  close(): void;
}

const url = (path: string) => new URL(path, document.baseURI).href;

async function create(model: Model, delegate: Delegate): Promise<Detector> {
  const files = await FilesetResolver.forVisionTasks(url('wasm'));
  if (model === 'person') {
    const task = await ObjectDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: url('models/person.tflite'), delegate },
      runningMode: 'VIDEO',
      categoryAllowlist: ['person'],
      scoreThreshold: 0.4,
      maxResults: 6,
    });
    return {
      model,
      delegate,
      close: () => task.close(),
      detect: (frame, now) => task.detectForVideo(frame, now).detections.flatMap((d) => {
        const b = d.boundingBox;
        if (!b) return [];
        return [{
          box: { x: b.originX / frame.width, y: b.originY / frame.height, w: b.width / frame.width, h: b.height / frame.height },
          score: d.categories[0]?.score ?? 0,
        }];
      }),
    };
  }
  const task = await PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: url('models/pose.task'), delegate },
    runningMode: 'VIDEO',
    numPoses: 4,
  });
  return {
    model,
    delegate,
    close: () => task.close(),
    detect: (frame, now) => task.detectForVideo(frame, now).landmarks.flatMap((points) => {
      const seen = points.filter((p) => (p.visibility ?? 1) > 0.4);
      const nose = points[0];
      if (seen.length < 6 || !nose) return [];
      const xs = seen.map((p) => p.x), ys = seen.map((p) => p.y);
      const x = Math.min(...xs), w = Math.max(...xs) - x;
      const eyes = Math.min(...ys), bottom = Math.max(...ys);
      const y = Math.max(0, eyes - (bottom - eyes) * 0.07); // the landmarks stop at the eyes
      return [{
        box: { x: x - w * 0.1, y, w: w * 1.2, h: bottom - y },
        head: { x: nose.x, y: nose.y },
        score: seen.reduce((sum, p) => sum + (p.visibility ?? 1), 0) / seen.length,
      }];
    }),
  };
}

/** Prefers the GPU and falls back to the CPU where the browser cannot do it. */
export async function createDetector(model: Model, delegate: Delegate): Promise<Detector> {
  try {
    return await create(model, delegate);
  } catch (error) {
    if (delegate === 'CPU') throw error;
    console.warn('GPU not available, using the CPU', error);
    return create(model, 'CPU');
  }
}
