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
for (const path of ['/', '/work', '/no-such-page', '/lighthouse']) {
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
if (failed) process.exit(1);
