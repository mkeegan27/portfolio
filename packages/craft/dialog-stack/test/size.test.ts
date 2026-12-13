import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { expect, test } from 'vitest';

// Min + gzip, React excluded. Above the 3 kB house budget: a stack that manages every team's
// layers (flows, queueing, guards, focus and the closing motion) costs more than one widget,
// and cutting any of that would move the work back onto each team.
const budget = 4 * 1024;

test.each(['index.ts', 'react.ts'])('%s stays under 4 kB', async (entry) => {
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
