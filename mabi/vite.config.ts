import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Dev: client runs on 3001 and proxies API calls to the Mabi server (5001).
// Production: `npm run build` outputs client/dist, which the server serves.
export default defineConfig({
  // Relative base: the built index.html + assets work when uploaded to a
  // cPanel public_html root OR any subfolder (no absolute /assets paths).
  base: './',
  root: 'client',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    emptyOutDir: true
  },
  server: {
    host: '0.0.0.0',
    port: 3001,
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true
      }
    }
  }
});
