import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained index.html: opens from disk, a USB stick or any static host, with no internet needed.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
});
