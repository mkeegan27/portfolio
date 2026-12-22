import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const work = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/work' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      summary: z.string(),
      published: z.coerce.date(),
      // Drafts render in `astro dev` only, so a case study can be written in place before it ships.
      draft: z.boolean().default(false),
      // Games are also listed on Play, where the title always opens the game.
      game: z.boolean().default(false),
      // The project itself, when it lives somewhere you can open. Until the case study is written
      // (an empty body), the listing links here instead.
      url: z.url().optional(),
      code: z.url().optional(),
      // What it's built with, for a reader who only has time for one line.
      stack: z.array(z.string()).optional(),
      // Most readers never open the project, so the page shows what it looks like. The thumbnail
      // is a tighter crop for lists, where the whole screenshot would be too small to read.
      screenshot: z.object({ src: image(), alt: z.string() }).optional(),
      thumbnail: image().optional(),
    }),
});

export const collections = { work };
