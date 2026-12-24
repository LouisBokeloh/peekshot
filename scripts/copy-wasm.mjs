// Serve the MediaPipe runtime ourselves, so the game needs no third-party CDN.
import { cpSync, mkdirSync } from 'node:fs';

const from = 'node_modules/@mediapipe/tasks-vision/wasm/';
mkdirSync('public/wasm', { recursive: true });
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) cpSync(from + file, 'public/wasm/' + file);
