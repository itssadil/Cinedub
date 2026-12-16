import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  build: {
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('rapier')) return 'rapier';
          if (id.includes('three') || id.includes('@react-three')) return 'three';
          return undefined;
        },
      },
    },
  },
});
