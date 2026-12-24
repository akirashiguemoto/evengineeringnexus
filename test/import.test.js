import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { listIssues, countTopics, searchIssues, relatedIssues, getIssue, listVideos, setTopics, unlockTopics, getStartHere, setStartHere, countClick, clickReport } from '../src/lib/db.js';
import { importXml, importFeed, importVideoXml } from '../src/lib/import.js';
import { topicsFor } from '../src/lib/topics.js';

// The small part of the Cloudflare D1 interface the site uses, backed by real SQLite.
function testDb() {
  const sqlite = new DatabaseSync(':memory:');
  const prepare = (sql, args = []) => ({
    bind: (...next) => prepare(sql, next),
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    run: async () => sqlite.prepare(sql).run(...args),
  });
  return { sqlite, prepare, batch: async (list) => { for (const s of list) await s.run(); } };
}

const feed = (slug, title, day = '04') =>
  `<rss><channel><item><title>${title}</title><link>https://x.substack.com/p/${slug}</link>` +
  `<pubDate>Mon, ${day} May 2026 10:00:00 GMT</pubDate></item></channel></rss>`;

test('an empty database reads as no issues', async () => {
  const db = testDb();
  assert.deepEqual(await listIssues(db), []);
  assert.equal((await countTopics(db)).size, 0);
});

test('keeps old issues, updates edited ones and filters by topic', async () => {
  const db = testDb();
  await importXml(db, feed('a', 'Battery cells'));
  await importXml(db, feed('b', 'Gearbox teardown', '11'));
  await importXml(db, feed('b', 'Gearbox teardown, updated', '11'));
  assert.deepEqual((await listIssues(db)).map((i) => i.title), ['Gearbox teardown, updated', 'Battery cells']);
  assert.deepEqual((await listIssues(db, { topic: 'gearboxes' })).map((i) => i.slug), ['b']);
});

test('does not overwrite hand-edited topics', async () => {
  const db = testDb();
  await importXml(db, feed('a', 'Battery cells'));
  db.sqlite.exec("UPDATE issues SET topics_locked = 1; UPDATE issue_topics SET topic = 'motors'");
  await importXml(db, feed('a', 'Battery cells'));
  assert.deepEqual((await listIssues(db))[0].topics, ['motors']);
});

test('fails loudly on a blocked or empty feed', async () => {
  const db = testDb();
  await assert.rejects(importFeed(db, async () => new Response('no', { status: 403 })), /403/);
  await assert.rejects(importXml(db, '<html>challenge</html>'), /No issues/);
});

test('retries a rate-limited feed, then gives up after the last delay', async () => {
  const db = testDb();
  const waits = [];
  const wait = async (ms) => waits.push(ms);
  const replies = [new Response('slow down', { status: 429 }), new Response(feed('a', 'Battery cells'))];
  assert.equal(await importFeed(db, async () => replies.shift(), wait), 1);
  assert.deepEqual(waits, [2000]);

  const always429 = async () => new Response('slow down', { status: 429 });
  waits.length = 0;
  await assert.rejects(importFeed(db, always429, wait), /429/);
  assert.deepEqual(waits, [2000, 5000, 10000]);

  waits.length = 0;
  await assert.rejects(importFeed(db, async () => new Response('no', { status: 403 }), wait), /403/);
  assert.deepEqual(waits, []);
});

test('motors, power electronics and gearboxes are separate topics', () => {
  assert.deepEqual(topicsFor({ title: 'Stator windings' }), ['motors']);
  assert.deepEqual(topicsFor({ title: 'SiC inverter' }), ['power-electronics']);
  assert.deepEqual(topicsFor({ title: 'Two-speed gearbox' }), ['gearboxes']);
});

test('searches issue text, ignores search syntax and finds related issues', async () => {
  const db = testDb();
  await importXml(db, feed('a', 'Battery cells'));
  await importXml(db, feed('b', 'Battery recycling plant', '11'));
  assert.deepEqual((await searchIssues(db, 'recycl')).map((i) => i.slug), ['b']);
  assert.deepEqual(await searchIssues(db, '"*) OR ('), []);
  assert.deepEqual(await searchIssues(db, '   '), []);
  assert.deepEqual((await relatedIssues(db, 'a')).map((i) => i.slug), ['b']);
  assert.equal(await getIssue(db, 'missing'), null);
});

test('imports videos once each and rejects bad entries', async () => {
  const db = testDb();
  const entry = (id) =>
    `<entry><yt:videoId>${id}</yt:videoId><title>Gears &amp; motors</title><published>2026-05-04T10:00:00+00:00</published></entry>`;
  const xml = `<feed>${entry('abcdefghijk')}${entry('"><script>')}</feed>`;
  await importVideoXml(db, xml);
  await importVideoXml(db, xml);
  assert.deepEqual((await listVideos(db)).map((v) => [v.id, v.title]), [['abcdefghijk', 'Gears & motors']]);
});

test('saves hand-picked topics, Start Here and click totals', async () => {
  const db = testDb();
  await importXml(db, feed('a', 'Battery cells'));
  assert.equal(await getStartHere(db), null);
  await setTopics(db, 'a', ['motors']);
  await importXml(db, feed('a', 'Battery cells'));
  assert.deepEqual((await listIssues(db))[0].topics, ['motors']);
  await unlockTopics(db, 'a');
  await importXml(db, feed('a', 'Battery cells'));
  assert.deepEqual((await listIssues(db))[0].topics, ['batteries']);
  await setStartHere(db, []);
  assert.deepEqual(await getStartHere(db), []);
  await countClick(db, 'youtube', '/', '2026-12-01');
  await countClick(db, 'youtube', '/', '2026-12-01');
  await countClick(db, 'youtube', '/', '2026-01-01');
  const report = await clickReport(db, 30, new Date('2026-12-23T00:00:00Z'));
  assert.deepEqual(report.map((r) => ({ ...r })), [{ kind: 'youtube', page: '/', total: 2 }]);
});
