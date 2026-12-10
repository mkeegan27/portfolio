import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import type { AstroIntegration } from 'astro';
import { renderShareImage } from './share-image';
import { buildSitemap, readShareMeta } from './share-meta';

/**
 * After the build, gives every indexable page a share image and lists it in `sitemap.xml`. Both
 * read the page's own meta tags, so a page is described in one place: its `<Base>` props.
 */
export function searchFiles(): AstroIntegration {
  return {
    name: 'search-files',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const pages = (await readdir(dir, { recursive: true })).filter((file) =>
          file.endsWith('.html'),
        );
        const urls: string[] = [];
        for (const page of pages) {
          const meta = readShareMeta(await readFile(new URL(page, dir), 'utf8'));
          if (meta === undefined) continue;
          urls.push(meta.url);
          const image = new URL(`.${new URL(meta.image).pathname}`, dir);
          await mkdir(new URL('.', image), { recursive: true });
          await writeFile(image, await renderShareImage(meta));
        }
        await writeFile(new URL('sitemap.xml', dir), buildSitemap(urls));
        logger.info(`${String(urls.length)} pages in sitemap.xml, each with a share image`);
      },
    },
  };
}
