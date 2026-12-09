import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { expect, test } from 'vitest';

async function gzipped(entry: string, external: string[]) {
  const result = await build({
    entryPoints: [new URL(`../src/${entry}`, import.meta.url).pathname],
    bundle: true,
    minify: true,
    format: 'esm',
    external: ['react', 'react/jsx-runtime', ...external],
    write: false,
  });
  const [file] = result.outputFiles;
  return gzipSync(file?.contents ?? new Uint8Array()).byteLength;
}

// What every page with captions loads: the element and the box that reserves their space.
test.each(['index.ts', 'react.ts'])('%s stays under 1.5 kB without the engine', async (entry) => {
  expect(await gzipped(entry, ['./engine.js'])).toBeLessThanOrEqual(1.5 * 1024);
});

// Loads only when a demo is near the screen or in use, so it gets a looser budget.
test('the engine stays under 8 kB', async () => {
  expect(await gzipped('engine.ts', ['./element.js'])).toBeLessThanOrEqual(8 * 1024);
});
