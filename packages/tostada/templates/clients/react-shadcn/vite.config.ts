import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const dev = process.env.NODE_ENV !== 'production';

export default defineConfig({
  plugins: [react()],
  base: dev ? '/' : '/app/',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: '../server/priv/static/app',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        cookieDomainRewrite: 'localhost',
      },
      '/users': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        cookieDomainRewrite: 'localhost',
      },
      '/socket': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        ws: true,
      },
      '/live': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        ws: true,
      },
      '/assets': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
