import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const src = new URL('../src/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, src), 'utf8');

function declaredTokens(css: string): Set<string> {
  return new Set(Array.from(css.matchAll(/(--[\w-]+)\s*:/g), (match) => match[1] ?? ''));
}

const primitives = declaredTokens(read('primitives.css'));
const semantic = declaredTokens(read('semantic.css'));
const themes = readdirSync(new URL('themes/', src)).map((file) => ({
  file,
  tokens: declaredTokens(read(`themes/${file}`)),
}));

describe('tokens', () => {
  test('keeps primitive and semantic token names apart', () => {
    const shared = [...semantic].filter((token) => primitives.has(token));
    expect(shared).toEqual([]);
  });

  test.each(themes)('$file only changes semantic tokens', ({ tokens }) => {
    const notSemantic = [...tokens].filter((token) => !semantic.has(token));
    expect(notSemantic).toEqual([]);
  });

  test.each(themes)('$file can be previewed on a single element', ({ file }) => {
    const name = file.replace(/\.css$/, '');
    expect(read(`themes/${file}`)).toContain(`[data-theme-preview='${name}']`);
  });

  test('loads every theme preset', () => {
    const entry = read('tokens.css');
    for (const { file } of themes) {
      expect(entry).toContain(`./themes/${file}`);
    }
  });
});
