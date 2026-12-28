import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

/**
 * Writes offline.json, the list of what has to be downloaded to play without a connection (src/ui/offline.ts). Left out: the page itself,
 * which is fetched last, the worker, which the browser keeps, and the .woff copies of the typeface, which only very old browsers ask for.
 */
const offlineList = () => ({
  name: 'offline-list', apply: 'build' as const,
  writeBundle({ dir }: { dir?: string }) {
    const hash = createHash('sha256'), files = readdirSync(dir!, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
      .map((f) => join(f.parentPath, f.name).slice(dir!.length + 1).replaceAll('\\', '/')).filter((f) => !/\.woff$|^sw\.js$|^offline\.json$/.test(f)).sort();
    const sized = files.map((f) => { const data = readFileSync(join(dir!, f)); hash.update(f).update(data); return [f, data.length] as const; });
    writeFileSync(join(dir!, 'offline.json'), JSON.stringify({ version: hash.digest('hex').slice(0, 12), files: sized.filter(([f]) => f !== 'index.html') }));
  },
});

export default defineConfig({
  base: './', // relative URLs so the build runs from any folder or static host
  plugins: [preact(), offlineList()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
});
