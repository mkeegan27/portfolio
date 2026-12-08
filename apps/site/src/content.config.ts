import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const work = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/work' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    published: z.coerce.date(),
    // Drafts render in `astro dev` only, so a case study can be written in place before it ships.
    draft: z.boolean().default(false),
    // The project itself, when it lives somewhere you can open. Until the case study is written
    // (an empty body), the listing links here instead.
    url: z.url().optional(),
  }),
});

export const collections = { work };
