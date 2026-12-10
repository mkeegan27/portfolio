// Reads back the share and search tags `layouts/Base.astro` writes into each built page, so the
// share images and the sitemap come from the same title, description and URL a page declares.

export const shareImageSize = { width: 1200, height: 630 } as const;

export interface ShareMeta {
  title: string;
  description: string;
  url: string;
  image: string;
}

const metaPattern = /<meta\b[^>]*>/g;
const attributePattern = /\b(property|name|content)="([^"]*)"/g;

const entities: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
};

function decode(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (entity) => entities[entity] ?? entity);
}

/** Every `<meta property|name="…" content="…">` in the page, keyed by its property or name. */
export function readMetaTags(html: string): Map<string, string> {
  const tags = new Map<string, string>();
  for (const [tag] of html.matchAll(metaPattern)) {
    const attributes = new Map<string, string>();
    for (const [, key = '', value = ''] of tag.matchAll(attributePattern)) {
      attributes.set(key, decode(value));
    }
    const key = attributes.get('property') ?? attributes.get('name');
    const content = attributes.get('content');
    if (key !== undefined && content !== undefined) tags.set(key, content);
  }
  return tags;
}

/** The page's share card, or `undefined` for a page that isn't meant to be shared or indexed. */
export function readShareMeta(html: string): ShareMeta | undefined {
  const tags = readMetaTags(html);
  if (tags.get('robots')?.includes('noindex') === true) return undefined;
  const title = tags.get('og:title');
  const description = tags.get('og:description');
  const url = tags.get('og:url');
  const image = tags.get('og:image');
  if (title === undefined || description === undefined || url === undefined) return undefined;
  if (image === undefined) return undefined;
  return { title, description, url, image };
}

/** Where a page's share image is served: `/og/index.png` for the home page, `/og/work.png` for `/work`. */
export function shareImagePath(pathname: string): string {
  return `/og/${pathname === '/' ? 'index' : pathname.replace(/^\//, '')}.png`;
}

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** A sitemap of the given absolute URLs, sorted so the file only changes when the pages do. */
export function buildSitemap(urls: readonly string[]): string {
  const entries = [...new Set(urls)]
    .sort()
    .map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}
