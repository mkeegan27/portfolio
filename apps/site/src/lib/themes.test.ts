import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { themes } from './themes';

// The header swatches and the theme screenshot matrix both read `themes`, so a preset missing from
// it would ship without a swatch or a single check.
test('lists every theme preset in the tokens package', () => {
  const presets = readdirSync(new URL('../../../../packages/tokens/src/themes/', import.meta.url))
    .filter((file) => file.endsWith('.css'))
    .map((file) => file.replace(/\.css$/, ''));
  expect([...themes].sort()).toEqual(['default', ...presets].sort());
});
