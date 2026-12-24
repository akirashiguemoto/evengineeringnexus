import { handle } from '@astrojs/cloudflare/handler';
import { importFeed, importVideos } from './lib/import.js';
import { canonicalUrl } from './lib/canonical.js';

export default {
  fetch(request, env, ctx) {
    const target = canonicalUrl(request.url);
    return target ? Response.redirect(target, 301) : handle(request, env, ctx);
  },
  // Runs on the schedule in cloudflare.config.ts. A thrown error shows up as a failed run.
  async scheduled(_controller, env) {
    // One source failing must not stop the other.
    const results = await Promise.allSettled([importFeed(env.DB), importVideos(env.DB)]);
    console.log(results.map((r) => (r.status === 'fulfilled' ? `imported ${r.value}` : r.reason.message)).join('; '));
    // Both feeds fail now and then on their own; the next hourly run retries.
    // Only mark the run as failed when nothing at all could be imported.
    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length === results.length) throw failed[0].reason;
  },
};
