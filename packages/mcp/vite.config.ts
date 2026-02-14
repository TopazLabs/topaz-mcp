import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { resolve } from 'path';

export default defineConfig({
  root: resolve(__dirname, 'src/apps'),
  plugins: [viteSingleFile()],
  build: {
    outDir: resolve(__dirname, 'dist/apps'),
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(__dirname, 'src/apps/viewer.html'),
    },
  },
});
