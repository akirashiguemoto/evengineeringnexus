import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, decodeEntities } from '../src/lib/feed.js';

const item = (title, link, date) =>
  `<item><title><![CDATA[${title}]]></title><description><![CDATA[Europe&#8217;s plan]]></description>` +
  `<link>${link}</link><pubDate>${date}</pubDate></item>`;
const feed = (...items) => `<rss><channel>${items.join('')}</channel></rss>`;

test('returns issues newest first with decoded text', () => {
  const issues = parseFeed(
    feed(
      item('Old', 'https://x.substack.com/p/old', 'Mon, 04 May 2026 10:00:00 GMT'),
      item('New', 'https://x.substack.com/p/new', 'Mon, 11 May 2026 10:00:00 GMT'),
    ),
  );
  assert.deepEqual(issues.map((i) => i.slug), ['new', 'old']);
  assert.equal(issues[0].summary, 'Europe’s plan');
});

test('skips items without a safe link and handles a single item', () => {
  assert.equal(parseFeed(feed(item('Bad', 'javascript:alert(1)', 'Mon, 04 May 2026 10:00:00 GMT'))).length, 0);
});

test('leaves unknown entities alone', () => {
  assert.equal(decodeEntities('&bogus; &amp; &#x41;'), '&bogus; & A');
});

test('replaces a section-label subtitle with the opening paragraph', () => {
  const xml = feed(
    '<item><title>T</title><description>What Else Mattered</description><link>https://x.substack.com/p/t</link>' +
      '<pubDate>Mon, 04 May 2026 10:00:00 GMT</pubDate><content:encoded><![CDATA[<p>Short.</p>' +
      '<p>A long enough opening paragraph that explains what this <em>issue</em> is really about.</p>]]></content:encoded></item>',
  );
  assert.equal(parseFeed(xml)[0].summary, 'A long enough opening paragraph that explains what this issue is really about.');
});

test('reads numbered stories and the number of the week, and drops logo covers', () => {
  const body =
    '<h3>1. Trucks arrive</h3><h2>One Number to Watch</h2><p><strong>90%</strong></p>' +
    '<p>First point. Second point. Third point.</p><p><em>Source: <a href="https://example.org/a">Example</a></em></p><h2>Next</h2>';
  const [issue] = parseFeed(
    '<rss><channel><image><url>https://cdn.test/fetch/logo.png</url></image><item><title>T</title>' +
      '<link>https://x.substack.com/p/t</link><pubDate>Mon, 04 May 2026 10:00:00 GMT</pubDate>' +
      `<enclosure url="https://cdn.test/other/logo.png"/><content:encoded><![CDATA[${body}]]></content:encoded></item></channel></rss>`,
  );
  assert.equal(issue.image, null);
  assert.deepEqual(issue.stories, ['Trucks arrive']);
  assert.deepEqual(issue.number, {
    value: '90%',
    text: 'First point. Second point.',
    source: { name: 'Example', url: 'https://example.org/a' },
  });
});
