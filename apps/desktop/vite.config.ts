import process from 'node:process';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const host = process.env.TAURI_DEV_HOST;
const TAURI_DEV_PORT = 1420;
const TAURI_HMR_PORT = 1421;

export default defineConfig({
  plugins: [react(), tailwindcss()],

  // Keep Vite from obscuring Rust errors.
  clearScreen: false,
  server: {
    // Tauri expects a fixed port.
    port: TAURI_DEV_PORT,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: TAURI_HMR_PORT } : undefined,
    watch: { ignored: ['**/src-tauri/**'] },
  },

  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
