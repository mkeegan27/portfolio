import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { jsWeight } from './src/lib/js-weight';

export default defineConfig({
  site: 'https://mikekeegan.com',
  // `/work` rather than `/work/`: Workers static assets serves `work.html` at `/work`.
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [react(), jsWeight()],
  // Static pages can't send headers per build, so Astro hashes every inline script and style into
  // a CSP meta tag. Directives a meta tag can't carry, like frame-ancestors, are in public/_headers.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
    },
  },
});
