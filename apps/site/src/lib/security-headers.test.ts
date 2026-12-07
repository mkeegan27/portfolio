import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import { headersFor, missingHeaders, requiredHeaders } from './security-headers';

describe('public/_headers', () => {
  const read = () => readFile(new URL('../../public/_headers', import.meta.url), 'utf8');

  test('sets every required security header on all paths', async () => {
    const headers = headersFor(await read(), '/*');
    expect(requiredHeaders.filter((name) => !headers.has(name))).toEqual([]);
  });

  test('lets browsers keep hashed build assets without asking again', async () => {
    const headers = headersFor(await read(), '/_astro/*');
    expect(headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
  });
});

describe('headersFor', () => {
  test('reads only the rules for the given pattern', () => {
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
    expect(headersFor(file, '/*')).toEqual(
      new Map([
        ['x-content-type-options', 'nosniff'],
        ['permissions-policy', 'camera=()'],
      ]),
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
