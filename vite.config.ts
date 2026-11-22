import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Разделение на чанки для оптимизации bundle size
          vendor: ['react', 'react-dom', 'react-router-dom'],
          ui: ['boxicons', 'axios', 'socket.io-client'],
          utils: ['lodash'],
        },
      },
    },
    // Оптимизация размера бандла
    minify: 'terser',
    // Разделение CSS
    cssCodeSplit: true,
    // Source maps только для development
    sourcemap: false,
  },
  server: {
    proxy: {
      '/auth-api': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/auth-api/, ''),
      },
      '/api/voice': {
        target: 'http://127.0.0.1:8090',
        changeOrigin: true,
      },
      '/api/calls': {
        target: 'http://127.0.0.1:8090',
        changeOrigin: true,
      },
      '/api': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: 'ws://127.0.0.1:8080',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
