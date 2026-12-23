import { env } from 'cloudflare:workers';
import { listIssues, countTopics } from '../lib/db.js';

export async function GET({ site }) {
  const [issues, topics] = await Promise.all([listIssues(env.DB), countTopics(env.DB)]);
  const paths = [
    '/', '/start-here', '/archive', '/videos', '/resources', '/glossary', '/tools', '/about', '/subscribe',
    ...[...topics.keys()].map((topic) => `/archive?topic=${topic}`),
    ...issues.map((issue) => `/issues/${encodeURIComponent(issue.slug)}`),
  ];
  const urls = paths.map((path) => `<url><loc>${new URL(path, site).href.replaceAll('&', '&amp;')}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
    { headers: { 'content-type': 'application/xml; charset=utf-8' } },
  );
}
