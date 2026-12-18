import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  // Only the Mercpoint public folder is copied. Pleziah's old public assets,
  // including unrelated app media, stay out of the Mercpoint production dist.
  publicDir: fileURLToPath(new URL('./mercpoint-public', import.meta.url)),
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  optimizeDeps: { exclude: ['lucide-react'] }
});