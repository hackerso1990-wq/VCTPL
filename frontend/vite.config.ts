import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5174,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        // Integration instance: Django/Daphne runs on port 8001
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        // Integration instance: WebSocket on port 8001
        target: 'ws://127.0.0.1:8001',
        ws: true,
        changeOrigin: true,
      },
      '/media': {
        // Serve uploaded university logos & branding assets from Django/Daphne
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
