import react from '@astrojs/react';
import { defineConfig } from 'astro/config';
import { jsWeight } from './src/lib/js-weight';
import { searchFiles } from './src/lib/search-files';

export default defineConfig({
  site: 'https://mikekeegan.com',
  // `/work` rather than `/work/`: Workers static assets serves `work.html` at `/work`.
  trailingSlash: 'never',
  build: {
    format: 'file',
    // The CSS is about 2 kB gzipped. Inlining it means the first frame is always styled: Chrome
    // painted the page once without the external stylesheet, then shifted everything into place.
    // Inline CSS isn't cached between pages: docs/decisions/6-inline-css.md says when to revisit.
    inlineStylesheets: 'always',
  },
  integrations: [react(), jsWeight(), searchFiles()],
  // Static pages can't send headers per build, so Astro hashes every inline script and style into
  // a CSP meta tag. Directives a meta tag can't carry, like frame-ancestors, are in public/_headers.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        // Cloudflare Web Analytics: Cloudflare injects its beacon, which reports to its own origin.
        "connect-src 'self' https://cloudflareinsights.com",
      ],
      scriptDirective: {
        resources: ["'self'", 'https://static.cloudflareinsights.com'],
      },
    },
  },
});
