import { defineConfig } from 'vite';

// Relative base: the same build works on GitHub Pages and any other host.
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
