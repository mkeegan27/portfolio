// Lighthouse on every built page, in every theme, on mobile and desktop. `lhci assert` then holds
// each combination to the budgets in lighthouserc.json.
//
// `lhci collect` can't do this on its own: a theme is saved in localStorage, and Lighthouse clears
// storage before each run. Keeping storage would also keep the HTTP cache, so every run after the
// first would load warm. This seeds the theme and clears only the cache instead.
//
// Usage: node scripts/lighthouse.ts [theme…]   (no themes: all of them)
import lighthouse, { desktopConfig } from 'lighthouse';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import puppeteer from 'puppeteer-core';
import config from '../lighthouserc.json' with { type: 'json' };
import { themeStorageKey, themes } from '../src/lib/themes.ts';

const dist = join(import.meta.dirname, '../dist');
const output = join(import.meta.dirname, '../.lighthouseci');

const requested = process.argv.slice(2);
const unknown = requested.filter((theme) => !(themes as readonly string[]).includes(theme));
if (unknown.length > 0) throw new Error(`Unknown theme: ${unknown.join(', ')}`);
const runThemes = requested.length > 0 ? requested : themes;

// Every page in the build, so a new page is covered without touching this file. A page that asks
// not to be indexed, like the 404 page, does so on purpose, so it skips only the audit for that.
const files = (await readdir(dist, { recursive: true, encoding: 'utf8' }))
  .filter((file) => file.endsWith('.html'))
  .sort();
const pages = await Promise.all(
  files.map(async (file) => ({
    path: `/${file.replace(/\.html$/, '').replace(/^index$/, '')}`,
    noindex: /<meta name="robots" content="noindex"/.test(await readFile(join(dist, file), 'utf8')),
  })),
);

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// Serves dist the way production does: `/work` is work.html, text is compressed and hashed assets
// are cached for good (public/_headers). The 404 page is served at /404 with a 200, because
// Lighthouse won't audit an error response.
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const candidates = pathname === '/' ? ['index.html'] : [pathname, `${pathname}.html`];
  void (async () => {
    for (const candidate of candidates) {
      const file = join(dist, candidate);
      if (!file.startsWith(dist)) break;
      const body = await readFile(file).catch(() => undefined);
      if (body === undefined) continue;
      const type = types[extname(file)] ?? 'application/octet-stream';
      const compress = /text|javascript|xml|svg/.test(type);
      response.writeHead(200, {
        'content-type': type,
        ...(compress && { 'content-encoding': 'gzip' }),
        ...(pathname.startsWith('/_astro/') && {
          'cache-control': 'public, max-age=31536000, immutable',
        }),
      });
      response.end(compress ? gzipSync(body) : body);
      return;
    }
    response.writeHead(404).end();
  })();
});
await new Promise<void>((resolve) => server.listen(0, resolve));
const origin = `http://localhost:${String((server.address() as AddressInfo).port)}`;

// The Chromium Playwright already installed for the e2e tests. CHROME_PATH overrides it.
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? chromium.executablePath(),
  // Playwright launches Chromium without its sandbox by default, so the e2e tests do too.
  args: ['--no-sandbox'],
});

const devices = ['mobile', 'desktop'] as const;
const runs = config.ci.collect.numberOfRuns;

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

let saved = 0;
try {
  for (const theme of runThemes) {
    for (const device of devices) {
      for (const { path, noindex } of pages) {
        // The query string is ignored by the site. It gives each combination its own URL, which
        // is what `lhci assert` groups runs by.
        const url = `${origin}${path}?theme=${theme}&device=${device}`;
        for (let run = 1; run <= runs; run++) {
          const page = await browser.newPage();
          // A first visit: nothing cached. A returning visitor's theme, as the header saves it.
          const session = await page.createCDPSession();
          await session.send('Network.clearBrowserCache');
          await page.goto(`${origin}/robots.txt`);
          await page.evaluate(
            (key, value) => {
              localStorage.setItem(key, value);
            },
            themeStorageKey,
            theme,
          );
          const result = await lighthouse(
            url,
            {
              disableStorageReset: true,
              logLevel: 'error',
              ...(noindex && { skipAudits: ['is-crawlable'] }),
            },
            device === 'desktop' ? desktopConfig : undefined,
            page,
          );
          await page.close();
          if (result === undefined) throw new Error(`Lighthouse returned nothing for ${url}`);
          const { lhr } = result;
          if (lhr.runtimeError !== undefined) {
            throw new Error(`${url}: ${lhr.runtimeError.code} ${lhr.runtimeError.message}`);
          }
          // Lighthouse CI's own file name pattern, so `lhci assert` and `lhci upload` find them.
          await writeFile(
            join(output, `lhr-${String(Date.now())}-${String(saved++)}.json`),
            result.report as string,
          );
          const score = Math.round((lhr.categories.performance?.score ?? 0) * 100);
          console.log(
            `${theme} ${device} ${path} run ${String(run)}: performance ${String(score)}`,
          );
        }
      }
    }
  }
} finally {
  await browser.close();
  server.close();
}
