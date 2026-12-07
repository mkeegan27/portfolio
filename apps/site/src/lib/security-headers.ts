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

/** Headers the rules for one URL pattern in a `_headers` file set, keyed by lowercased name. */
export function headersFor(file: string, pattern: string): Map<string, string> {
  const headers = new Map<string, string>();
  let inPattern = false;
  for (const line of file.split('\n')) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      inPattern = line.trim() === pattern;
      continue;
    }
    const match = /^\s+([^:!\s][^:]*):\s*(.*)$/.exec(line);
    if (inPattern && match?.[1] !== undefined) {
      headers.set(match[1].trim().toLowerCase(), (match[2] ?? '').trim());
    }
  }
  return headers;
}
