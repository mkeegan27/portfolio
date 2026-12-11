import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync(new URL('../src/dialog-stack.css', import.meta.url), 'utf8');

test('works on a page without the shared tokens', () => {
  const shared = Array.from(css.matchAll(/var\((--[\w-]+)(,)?/g))
    .filter(([, name]) => !name?.startsWith('--dialog-stack-'))
    .filter(([, , fallback]) => !fallback)
    .map(([, name]) => name);
  expect(shared).toEqual([]);
});
