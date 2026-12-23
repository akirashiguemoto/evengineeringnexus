import { parseFeed } from './feed.js';
import { topicsFor } from './topics.js';
import { saveIssues } from './db.js';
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
