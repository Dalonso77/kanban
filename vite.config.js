import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La interfaz vive en client/ y se compila a public/, que es lo que sirve Express.
export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: { outDir: '../public', emptyOutDir: true },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8080' } },
});
