import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { themes } from './themes';

// The Lighthouse job runs one theme per job, from a list in the workflow that YAML can't import.
test('the Lighthouse job covers every theme', () => {
  const workflow = readFileSync(
    new URL('../../../../.github/workflows/ci.yml', import.meta.url),
    'utf8',
  );
  const list = /^\s+theme: \[(?<names>[^\]]*)\]$/m.exec(workflow)?.groups?.names;
  expect(list?.split(',').map((name) => name.trim())).toEqual([...themes]);
});
