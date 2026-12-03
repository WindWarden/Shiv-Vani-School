import { defineConfig } from 'vite';
import fs from 'fs';
import path from 'path';

const BUILD_ID = Date.now().toString();

export default defineConfig({
  define: {
    __APP_BUILD_ID__: JSON.stringify(BUILD_ID)
  },
  plugins: [
    {
      name: 'write-build-id',
      closeBundle() {
        const outDir = path.resolve(process.cwd(), 'dist');
        if (fs.existsSync(outDir)) {
          fs.writeFileSync(path.join(outDir, 'build-id.txt'), BUILD_ID, 'utf8');
        }
      }
    }
  ],
  server: {
    port: 5173,
    host: true,
    strictPort: false,
    open: false,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true
      },
      '/health': {
        target: 'http://localhost:3001',
        changeOrigin: true
      },
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 1400
  }
});
