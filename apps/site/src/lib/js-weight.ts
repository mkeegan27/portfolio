import { readFile, readdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import type { AstroIntegration } from 'astro';

// Pages render before their scripts are bundled, so the footer gets a marker that the
// integration below swaps for the real number once the build is on disk.
export const jsWeightMarker = '<!--js-weight-->';

const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
const srcPattern = /\bsrc="([^"]+)"/;
const dataPattern = /\btype="application\/(?:ld\+)?json"/;

/** Gzipped bytes of every script a page runs, inline or external. */
export async function measureScripts(
  html: string,
  readAsset: (src: string) => Promise<Uint8Array>,
): Promise<number> {
  let total = 0;
  for (const [, attributes = '', body = ''] of html.matchAll(scriptPattern)) {
    if (dataPattern.test(attributes)) continue;
    const src = srcPattern.exec(attributes)?.[1];
    const bytes = src === undefined ? new TextEncoder().encode(body) : await readAsset(src);
    if (bytes.byteLength > 0) total += gzipSync(bytes).byteLength;
  }
  return total;
}

export function formatKilobytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

export function jsWeight(): AstroIntegration {
  return {
    name: 'js-weight',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const pages = (await readdir(dir, { recursive: true })).filter((file) =>
          file.endsWith('.html'),
        );
        for (const page of pages) {
          const url = new URL(page, dir);
          const html = await readFile(url, 'utf8');
          if (!html.includes(jsWeightMarker)) continue;
          const bytes = await measureScripts(html, (src) => readFile(new URL(`.${src}`, dir)));
          await writeFile(url, html.replace(jsWeightMarker, `js ${formatKilobytes(bytes)}`));
          logger.info(`${page}: ${formatKilobytes(bytes)} of JS`);
        }
      },
    },
  };
}
