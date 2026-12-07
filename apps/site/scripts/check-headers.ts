// Runs in the deploy job against the URL it just deployed: `node scripts/check-headers.ts <url>`.
import { missingHeaders } from '../src/lib/security-headers.ts';

const base = process.argv[2];
if (base === undefined) throw new Error('Usage: check-headers.ts <url>');

// A fresh deploy, or a custom domain's first certificate, can take a moment to answer.
async function fetchWithRetry(url: URL, attempts = 6): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url, { redirect: 'manual' });
    } catch (error) {
      if (attempt >= attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, 10_000));
    }
  }
}

let failed = false;
// Not the 404 page: Cloudflare doesn't apply `_headers` to the not-found response (checked on a
// preview, 2026-12-07). It still carries its CSP meta tag, and HSTS is set by every other page.
for (const path of ['/', '/work', '/lighthouse']) {
  const url = new URL(path, base);
  const response = await fetchWithRetry(url);
  const missing = missingHeaders(response.headers);
  if (missing.length > 0) {
    failed = true;
    console.error(`${url.href} (${String(response.status)}) is missing: ${missing.join(', ')}`);
  } else {
    console.log(`${url.href} (${String(response.status)}) sends every security header`);
  }
}
// Hashed assets must be cached for good, or every page re-checks its fonts.
const home = await (await fetchWithRetry(new URL('/', base))).text();
const asset = /\/_astro\/[^"')\s]+/.exec(home)?.[0];
if (asset === undefined) {
  failed = true;
  console.error('Found no /_astro/ asset on the home page to check caching');
} else {
  const cacheControl = (await fetchWithRetry(new URL(asset, base))).headers.get('cache-control');
  if (cacheControl?.includes('immutable') === true) {
    console.log(`${asset} is cached as immutable`);
  } else {
    failed = true;
    console.error(`${asset} has cache-control: ${String(cacheControl)}`);
  }
}

if (failed) process.exit(1);
