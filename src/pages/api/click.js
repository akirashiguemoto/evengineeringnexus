import { env } from 'cloudflare:workers';
import { parseClick } from '../../lib/clicks.js';
import { countClick } from '../../lib/db.js';

export async function POST({ request, url }) {
  if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
  const click = parseClick((await request.text()).slice(0, 500));
  if (!click) return new Response(null, { status: 400 });
  await countClick(env.DB, click.kind, click.page);
  return new Response(null, { status: 204 });
}
