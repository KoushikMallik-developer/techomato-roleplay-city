import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// The big model and texture files stay in public/assets and are served by the game server itself.
export default defineConfig({ root: path.join(import.meta.dirname, 'client'), publicDir: false, plugins: [react()], build: { outDir: '../dist', emptyOutDir: true, assetsDir: 'js', chunkSizeWarningLimit: 1500, target: 'es2022' } });
