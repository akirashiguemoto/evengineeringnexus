import { parseFeed, parseVideoFeed } from './feed.js';
import { topicsFor } from './topics.js';
import { saveIssues, saveVideos } from './db.js';
import { SITE } from './site.js';

export async function importXml(db, xml) {
  const issues = parseFeed(xml).map((issue) => ({ ...issue, topics: topicsFor(issue) }));
  // An error page or empty response must never count as a successful import.
  if (!issues.length) throw new Error('No issues found in the feed');
  await saveIssues(db, issues);
  return issues.length;
}

const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Substack sometimes answers 429 to Cloudflare's shared addresses, so wait and try again.
export async function fetchWithRetry(url, options, fetcher = fetch, wait = sleep, delays = [2000, 5000, 10000]) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetcher(url, options);
    if (response.ok || !RETRY_STATUSES.has(response.status) || attempt >= delays.length) return response;
    const retryAfter = Number(response.headers?.get?.('retry-after'));
    const pause = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 10000) : delays[attempt];
    await wait(pause);
  }
}

export async function importFeed(db, fetcher = fetch, wait = sleep) {
  const response = await fetchWithRetry(
    `${SITE.substack}/feed`,
    {
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; EVEngineeringNexus-site/1.0; +https://www.evengineeringnexus.com)',
        accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.8',
      },
    },
    fetcher,
    wait,
  );
  if (!response.ok) throw new Error(`Feed request failed with status ${response.status}`);
  return importXml(db, await response.text());
}

export async function importVideoXml(db, xml) {
  const videos = parseVideoFeed(xml);
  if (!videos.length) throw new Error('No videos found in the channel feed');
  await saveVideos(db, videos);
  return videos.length;
}

export async function importVideos(db, fetcher = fetch) {
  if (!SITE.youtubeChannelId) throw new Error('youtubeChannelId is not set in src/lib/site.js');
  const response = await fetcher(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${SITE.youtubeChannelId}`,
  );
  if (!response.ok) throw new Error(`Video feed request failed with status ${response.status}`);
  return importVideoXml(db, await response.text());
}
