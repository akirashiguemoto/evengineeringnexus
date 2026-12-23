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

export async function importFeed(db, fetcher = fetch) {
  const response = await fetcher(`${SITE.substack}/feed`, {
    headers: { 'user-agent': 'EVEngineeringNexus-site/1.0' },
  });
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
