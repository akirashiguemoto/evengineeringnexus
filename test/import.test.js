import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { listIssues, countTopics } from '../src/lib/db.js';
import { importXml, importFeed } from '../src/lib/import.js';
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

test('motors, power electronics and gearboxes are separate topics', () => {
  assert.deepEqual(topicsFor({ title: 'Stator windings' }), ['motors']);
  assert.deepEqual(topicsFor({ title: 'SiC inverter' }), ['power-electronics']);
  assert.deepEqual(topicsFor({ title: 'Two-speed gearbox' }), ['gearboxes']);
});
