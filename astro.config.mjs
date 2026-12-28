// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';

// Typefaces come from Fontshare and Google Fonts (free for commercial use) and are downloaded
// and self-hosted at build time by Astro's Fonts API. See DESIGN.md.
// Set OFFLINE_FONTS=1 to build without network access (falls back to system fonts).
const offline = process.env.OFFLINE_FONTS === '1';

export default defineConfig({
  site: 'https://www.justinchlo.ca',
  integrations: [mdx()],
  // The gym page came off the After hours shelf; old links land on the shelf.
  redirects: { '/outside/gym': '/outside/' },
  fonts: offline
    ? []
    : [
        {
          provider: fontProviders.fontshare(),
          name: 'Panchang',
          cssVariable: '--font-panchang',
          weights: [700, 800],
          styles: ['normal'],
          fallbacks: ['Arial Black', 'sans-serif'],
        },
        {
          provider: fontProviders.fontshare(),
          name: 'Switzer',
          cssVariable: '--font-switzer',
          weights: [400, 500, 600],
          styles: ['normal', 'italic'],
          fallbacks: ['system-ui', 'sans-serif'],
        },
        {
          // The serif on the After hours book covers (modern literary-fiction style).
          provider: fontProviders.google(),
          name: 'Instrument Serif',
          cssVariable: '--font-instrument-serif',
          weights: [400],
          styles: ['normal', 'italic'],
          fallbacks: ['Georgia', 'serif'],
        },
      ],
});
