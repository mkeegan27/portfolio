import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import { headersForAllPaths, missingHeaders, requiredHeaders } from './security-headers';

describe('public/_headers', () => {
  test('sets every required security header on all paths', async () => {
    const file = await readFile(new URL('../../public/_headers', import.meta.url), 'utf8');
    const names = headersForAllPaths(file);
    expect(requiredHeaders.filter((name) => !names.has(name))).toEqual([]);
  });
});

describe('headersForAllPaths', () => {
  test('reads only the rules for /*', () => {
    const file = [
      '# comment',
      '/*',
      '  X-Content-Type-Options: nosniff',
      '',
      '/lighthouse',
      '  Referrer-Policy: no-referrer',
      '/*',
      '  ! Server',
      '  Permissions-Policy: camera=()',
    ].join('\n');
    expect(headersForAllPaths(file)).toEqual(
      new Set(['x-content-type-options', 'permissions-policy']),
    );
  });
});

describe('missingHeaders', () => {
  test('names the required headers a response leaves out', () => {
    const headers = new Headers({ 'X-Content-Type-Options': 'nosniff' });
    expect(missingHeaders(headers)).toEqual(
      requiredHeaders.filter((name) => name !== 'x-content-type-options'),
    );
  });

  test('finds nothing missing when every header is sent', () => {
    const headers = new Headers(requiredHeaders.map((name): [string, string] => [name, 'x']));
    expect(missingHeaders(headers)).toEqual([]);
  });
});
