import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: './', // relative URLs so the build runs from any folder or static host
  plugins: [preact()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
});
