// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

// Set `site` to your real domain once you have one (used for sitemaps, social cards).
export default defineConfig({
  // site: 'https://example.com',
  integrations: [mdx()],
});
