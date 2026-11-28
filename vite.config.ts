import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    include: ['pdf-lib', 'jszip', 'qrcode']
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-icons': ['lucide-react'],
          'vendor-pdf': ['pdf-lib', 'pdfjs-dist'],
          'vendor-ocr': ['tesseract.js'],
          'vendor-utils': ['jszip', 'qrcode', 'canvas-confetti']
        }
      }
    }
  }
});
