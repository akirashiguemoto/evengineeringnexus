import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  site: 'https://www.evengineeringnexus.com',
  output: 'server',
  adapter: cloudflare({ imageService: 'passthrough' }),
  // The old site linked to /blog.
  redirects: { '/blog': '/archive' },
});
