import { describe, expect, test } from 'vitest';
import { buildSitemap, readShareMeta, shareImagePath } from './share-meta';

const page = (head: string) => `<!doctype html><html><head>${head}</head><body></body></html>`;

const shareTags = `
  <meta property="og:title" content="Sports parity">
  <meta property="og:description" content="Wins &amp; losses, &quot;live&quot;.">
  <meta property="og:url" content="https://mikekeegan.com/work/sports-parity">
  <meta property="og:image" content="https://mikekeegan.com/og/work/sports-parity.png">`;

describe('readShareMeta', () => {
  test('reads the title, description, URL and image a page declares', () => {
    expect(readShareMeta(page(shareTags))).toEqual({
      title: 'Sports parity',
      description: 'Wins & losses, "live".',
      url: 'https://mikekeegan.com/work/sports-parity',
      image: 'https://mikekeegan.com/og/work/sports-parity.png',
    });
  });

  test('skips a page marked noindex, even if it has share tags', () => {
    expect(readShareMeta(page(`<meta name="robots" content="noindex">${shareTags}`))).toBe(
      undefined,
    );
  });

  test('skips a page with no share tags', () => {
    expect(readShareMeta(page('<meta name="description" content="Lighthouse report">'))).toBe(
      undefined,
    );
  });
});

describe('shareImagePath', () => {
  test('names the home page image index, and mirrors every other path', () => {
    expect(shareImagePath('/')).toBe('/og/index.png');
    expect(shareImagePath('/work')).toBe('/og/work.png');
    expect(shareImagePath('/work/sports-parity')).toBe('/og/work/sports-parity.png');
  });
});

describe('buildSitemap', () => {
  test('lists each URL once, in a stable order, with XML escaped', () => {
    const sitemap = buildSitemap([
      'https://mikekeegan.com/work',
      'https://mikekeegan.com/',
      'https://mikekeegan.com/work',
      'https://mikekeegan.com/a&b',
    ]);
    expect(sitemap.match(/<loc>[^<]*<\/loc>/g)).toEqual([
      '<loc>https://mikekeegan.com/</loc>',
      '<loc>https://mikekeegan.com/a&amp;b</loc>',
      '<loc>https://mikekeegan.com/work</loc>',
    ]);
    expect(sitemap).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
  });
});
