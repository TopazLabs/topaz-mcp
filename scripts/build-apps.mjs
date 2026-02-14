#!/usr/bin/env node
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', 'src/apps');
const outDir = path.resolve(__dirname, '..', 'dist/apps');

const apps = ['viewer.html', 'config.html'];

for (const app of apps) {
  console.log(`Building ${app}...`);
  await build({
    root,
    plugins: [viteSingleFile()],
    build: {
      rollupOptions: {
        input: path.resolve(root, app),
      },
      outDir,
      emptyOutDir: false,
    },
    logLevel: 'warn',
  });
  console.log(`  ✓ ${app}`);
}
