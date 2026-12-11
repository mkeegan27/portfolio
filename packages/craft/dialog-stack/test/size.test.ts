import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { expect, test } from 'vitest';

// The house budget: 3 kB per component, min + gzip, React excluded.
const budget = 3 * 1024;

test.each(['index.ts', 'react.ts'])('%s stays under 3 kB', async (entry) => {
  const result = await build({
    entryPoints: [new URL(`../src/${entry}`, import.meta.url).pathname],
    bundle: true,
    minify: true,
    format: 'esm',
    external: ['react', 'react/jsx-runtime', 'react-dom'],
    write: false,
  });
  const [file] = result.outputFiles;
  expect(gzipSync(file?.contents ?? new Uint8Array()).byteLength).toBeLessThanOrEqual(budget);
});
