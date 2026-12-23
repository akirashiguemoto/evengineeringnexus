// Local development only: fills the local database. Returns 404 on the live site.
// GET fetches the real feed; POST imports the XML you send. Add ?type=videos for YouTube.
import { env } from 'cloudflare:workers';
import { importFeed, importXml, importVideos, importVideoXml } from '../lib/import.js';

async function run(task) {
  if (!import.meta.env.DEV) return new Response('Not found', { status: 404 });
  try {
    return new Response(`Imported ${await task()} items\n`);
  } catch (error) {
    return new Response(`${error.message}\n`, { status: 502 });
  }
}

export const prerender = false;
const isVideos = (url) => url.searchParams.get('type') === 'videos';
export const GET = ({ url }) => run(() => (isVideos(url) ? importVideos : importFeed)(env.DB));
export const POST = ({ request, url }) =>
  run(async () => (isVideos(url) ? importVideoXml : importXml)(env.DB, await request.text()));
