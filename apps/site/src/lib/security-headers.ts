// Every response must send these. `public/_headers` sets them, the unit test checks the file, and
// the deploy job checks the live response, since only Cloudflare applies `_headers`.
export const requiredHeaders = [
  'strict-transport-security',
  'content-security-policy',
  'x-content-type-options',
  'referrer-policy',
  'permissions-policy',
  'cross-origin-opener-policy',
] as const;

/** Names of required headers that a response doesn't send. */
export function missingHeaders(headers: Pick<Headers, 'has'>): string[] {
  return requiredHeaders.filter((name) => !headers.has(name));
}

/** Header names the `/*` rules in a `_headers` file set, lowercased. */
export function headersForAllPaths(file: string): Set<string> {
  const names = new Set<string>();
  let inAllPaths = false;
  for (const line of file.split('\n')) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      inAllPaths = line.trim() === '/*';
      continue;
    }
    const name = /^\s+([^:!\s][^:]*):/.exec(line)?.[1];
    if (inAllPaths && name !== undefined) names.add(name.trim().toLowerCase());
  }
  return names;
}
