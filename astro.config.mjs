import { defineConfig } from 'astro/config';

// Set SITE_URL (for example https://example.com) at build time to emit canonical and absolute Open Graph URLs.
export default defineConfig({
  output: 'static',
  site: process.env.SITE_URL || undefined,
});
