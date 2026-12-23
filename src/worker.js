import { handle } from '@astrojs/cloudflare/handler';
import { importFeed } from './lib/import.js';

export default {
  fetch: handle,
  // Runs on the schedule in cloudflare.config.ts. A thrown error shows up as a failed run.
  async scheduled(_controller, env) {
    console.log(`Imported ${await importFeed(env.DB)} issues`);
  },
};
