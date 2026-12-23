// Local development only: fills the local database. Returns 404 on the live site.
// GET fetches the real feed; POST imports the XML you send.
import { env } from 'cloudflare:workers';
import { importFeed, importXml } from '../lib/import.js';

async function run(task) {
  if (!import.meta.env.DEV) return new Response('Not found', { status: 404 });
  try {
    return new Response(`Imported ${await task()} issues\n`);
  } catch (error) {
    return new Response(`${error.message}\n`, { status: 502 });
  }
}

export const prerender = false;
export const GET = () => run(() => importFeed(env.DB));
export const POST = ({ request }) => run(async () => importXml(env.DB, await request.text()));
