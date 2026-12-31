import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Two pages: the museum and the isolated concept stage.
// A relative base lets the build run from any folder or static host.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: 'index.html', preview: 'preview.html' } },
  },
});
