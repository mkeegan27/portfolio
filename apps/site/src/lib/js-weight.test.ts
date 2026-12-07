import { gzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { formatKilobytes, measureScripts } from './js-weight';

const gzipped = (text: string) => gzipSync(new TextEncoder().encode(text)).byteLength;
const noAssets = () => Promise.reject(new Error('no external scripts expected'));

describe('measureScripts', () => {
  test('counts inline scripts gzipped', async () => {
    const code = 'document.documentElement.dataset.theme = "paper";';
    expect(await measureScripts(`<script>${code}</script>`, noAssets)).toBe(gzipped(code));
  });

  test('counts external scripts from their files', async () => {
    const code = 'console.log("island");'.repeat(20);
    const html = '<script type="module" src="/_astro/island.js"></script>';
    const read = (src: string) =>
      src === '/_astro/island.js'
        ? Promise.resolve(new TextEncoder().encode(code))
        : Promise.reject(new Error(src));
    expect(await measureScripts(html, read)).toBe(gzipped(code));
  });

  test('ignores JSON data blocks', async () => {
    const html = '<script type="application/ld+json">{"@type":"Person"}</script>';
    expect(await measureScripts(html, noAssets)).toBe(0);
  });

  test('reports zero for a page without scripts', async () => {
    expect(await measureScripts('<p>No scripts</p>', noAssets)).toBe(0);
  });
});

describe('formatKilobytes', () => {
  test('rounds to one decimal place', () => {
    expect(formatKilobytes(1536)).toBe('1.5 kB');
  });
});
