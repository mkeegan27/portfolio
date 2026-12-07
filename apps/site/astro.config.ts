import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://mikekeegan.com',
  // `/work` rather than `/work/`: Workers static assets serves `work.html` at `/work`.
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [react()],
});
