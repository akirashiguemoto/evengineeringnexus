// All SQL lives here. `db` is a Cloudflare D1 database.

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS issues (
    slug TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    url TEXT NOT NULL,
    image TEXT,
    published_at TEXT NOT NULL,
    stories TEXT NOT NULL,
    number TEXT,
    topics_locked INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS issue_topics (
    slug TEXT NOT NULL,
    topic TEXT NOT NULL,
    PRIMARY KEY (slug, topic)
  )`,
  `CREATE INDEX IF NOT EXISTS issues_by_date ON issues (published_at DESC)`,
  `CREATE VIRTUAL TABLE IF NOT EXISTS issue_search USING fts5 (
    slug UNINDEXED, title, summary, body, tokenize = 'porter unicode61'
  )`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS clicks (
    day TEXT NOT NULL,
    kind TEXT NOT NULL,
    page TEXT NOT NULL,
    total INTEGER NOT NULL,
    PRIMARY KEY (day, kind, page)
  )`,
  `CREATE TABLE IF NOT EXISTS videos (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    published_at TEXT NOT NULL
  )`,
];

export async function ensureSchema(db) {
  await db.batch(SCHEMA.map((sql) => db.prepare(sql)));
}

/**
 * Adds new issues and updates edited ones. Issues that have dropped out of the feed are kept.
 * Topics are left alone on issues marked topics_locked (hand-edited).
 */
export async function saveIssues(db, issues) {
  await ensureSchema(db);
  const statements = issues.flatMap((issue) => [
    db
      .prepare(
        `INSERT INTO issues (slug, title, summary, url, image, published_at, stories, number)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT (slug) DO UPDATE SET title = ?2, summary = ?3, url = ?4, image = ?5,
           published_at = ?6, stories = ?7, number = ?8`,
      )
      .bind(
        issue.slug,
        issue.title,
        issue.summary,
        issue.url,
        issue.image,
        issue.date,
        JSON.stringify(issue.stories),
        issue.number ? JSON.stringify(issue.number) : null,
      ),
    db
      .prepare(
        `DELETE FROM issue_topics WHERE slug = ?1
         AND NOT EXISTS (SELECT 1 FROM issues WHERE slug = ?1 AND topics_locked = 1)`,
      )
      .bind(issue.slug),
    db.prepare('DELETE FROM issue_search WHERE slug = ?1').bind(issue.slug),
    db
      .prepare('INSERT INTO issue_search (slug, title, summary, body) VALUES (?1, ?2, ?3, ?4)')
      .bind(issue.slug, issue.title, issue.summary, [...(issue.headings ?? []), issue.body ?? ''].join(' ')),
    ...issue.topics.map((topic) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO issue_topics (slug, topic)
           SELECT ?1, ?2 WHERE NOT EXISTS (SELECT 1 FROM issues WHERE slug = ?1 AND topics_locked = 1)`,
        )
        .bind(issue.slug, topic),
    ),
  ]);
  await db.batch(statements);
}

// Before the first import there are no tables yet; show an empty site instead of an error.
async function rows(statement) {
  try {
    return (await statement.all()).results;
  } catch (error) {
    if (String(error?.message).includes('no such table')) return [];
    throw error;
  }
}

/** Newest first, optionally only one topic. */
export async function listIssues(db, { topic } = {}) {
  const query = `SELECT i.*, (SELECT group_concat(topic) FROM issue_topics t WHERE t.slug = i.slug) AS topics
    FROM issues i
    ${topic ? 'WHERE EXISTS (SELECT 1 FROM issue_topics f WHERE f.slug = i.slug AND f.topic = ?1)' : ''}
    ORDER BY published_at DESC`;
  const statement = db.prepare(query);
  const found = await rows(topic ? statement.bind(topic) : statement);
  return found.map(toIssue);
}

function toIssue(row) {
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    url: row.url,
    image: row.image,
    date: row.published_at,
    stories: JSON.parse(row.stories),
    number: row.number ? JSON.parse(row.number) : null,
    topics: row.topics ? row.topics.split(',') : [],
  };
}

/** Map of topic slug to number of issues. */
export async function countTopics(db) {
  const found = await rows(db.prepare('SELECT topic, COUNT(*) AS total FROM issue_topics GROUP BY topic'));
  return new Map(found.map((row) => [row.topic, row.total]));
}

const WITH_TOPICS = `i.*, (SELECT group_concat(topic) FROM issue_topics t WHERE t.slug = i.slug) AS topics`;

export async function getIssue(db, slug) {
  const found = await rows(db.prepare(`SELECT ${WITH_TOPICS} FROM issues i WHERE i.slug = ?1`).bind(slug));
  return found.length ? toIssue(found[0]) : null;
}

/** Issues sharing the most topics with this one, newest first among equals. */
export async function relatedIssues(db, slug, limit = 3) {
  const found = await rows(
    db
      .prepare(
        `SELECT ${WITH_TOPICS}, COUNT(*) AS shared FROM issues i
         JOIN issue_topics other ON other.slug = i.slug
         JOIN issue_topics mine ON mine.topic = other.topic AND mine.slug = ?1
         WHERE i.slug != ?1
         GROUP BY i.slug ORDER BY shared DESC, i.published_at DESC LIMIT ?2`,
      )
      .bind(slug, limit),
  );
  return found.map(toIssue);
}

/** Turns what a visitor typed into a safe full-text query: every word must match, as a prefix. */
export function searchQuery(input = '') {
  const words = String(input).slice(0, 100).match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.slice(0, 8).map((word) => `"${word}"*`).join(' ');
}

/** Best matches first; title matches count most. Matches in `excerpt` are wrapped in \u0001 … \u0002. */
export async function searchIssues(db, input) {
  const query = searchQuery(input);
  if (!query) return [];
  const found = await rows(
    db
      .prepare(
        `SELECT ${WITH_TOPICS}, snippet(issue_search, -1, char(1), char(2), '…', 24) AS excerpt
         FROM issue_search JOIN issues i ON i.slug = issue_search.slug
         WHERE issue_search MATCH ?1
         ORDER BY bm25(issue_search, 0, 10, 5, 1) LIMIT 30`,
      )
      .bind(query),
  );
  return found.map((row) => ({ ...toIssue(row), excerpt: row.excerpt }));
}

export async function saveVideos(db, videos) {
  await ensureSchema(db);
  await db.batch(
    videos.map((video) =>
      db
        .prepare(
          `INSERT INTO videos (id, title, published_at) VALUES (?1, ?2, ?3)
           ON CONFLICT (id) DO UPDATE SET title = ?2, published_at = ?3`,
        )
        .bind(video.id, video.title, video.date),
    ),
  );
}

export async function listVideos(db, limit = 60) {
  const found = await rows(db.prepare('SELECT * FROM videos ORDER BY published_at DESC LIMIT ?1').bind(limit));
  return found.map((row) => ({ id: row.id, title: row.title, date: row.published_at }));
}

/** Replaces an issue's topics with a hand-picked set, which later imports leave alone. */
export async function setTopics(db, slug, topics) {
  await db.batch([
    db.prepare('UPDATE issues SET topics_locked = 1 WHERE slug = ?1').bind(slug),
    db.prepare('DELETE FROM issue_topics WHERE slug = ?1').bind(slug),
    ...topics.map((topic) =>
      db
        .prepare('INSERT OR IGNORE INTO issue_topics (slug, topic) SELECT slug, ?2 FROM issues WHERE slug = ?1')
        .bind(slug, topic),
    ),
  ]);
}

/** Hands topics back to the keyword rules, applied at the next import. */
export async function unlockTopics(db, slug) {
  await db.prepare('UPDATE issues SET topics_locked = 0 WHERE slug = ?1').bind(slug).run();
}

export async function lockedSlugs(db) {
  const found = await rows(db.prepare('SELECT slug FROM issues WHERE topics_locked = 1'));
  return new Set(found.map((row) => row.slug));
}

/** The Start Here list chosen on the admin page, or null if none has been saved. */
export async function getStartHere(db) {
  const found = await rows(db.prepare("SELECT value FROM settings WHERE key = 'start_here'"));
  return found.length ? JSON.parse(found[0].value) : null;
}

export async function setStartHere(db, slugs) {
  await ensureSchema(db);
  await db
    .prepare("INSERT INTO settings (key, value) VALUES ('start_here', ?1) ON CONFLICT (key) DO UPDATE SET value = ?1")
    .bind(JSON.stringify(slugs))
    .run();
}

export async function countClick(db, kind, page, day = new Date().toISOString().slice(0, 10)) {
  await db
    .prepare(
      `INSERT INTO clicks (day, kind, page, total) VALUES (?1, ?2, ?3, 1)
       ON CONFLICT (day, kind, page) DO UPDATE SET total = total + 1`,
    )
    .bind(day, kind, page)
    .run();
}

/** Click totals by kind and page over the last `days` days. */
export async function clickReport(db, days = 30, today = new Date()) {
  const since = new Date(today.valueOf() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  return rows(
    db
      .prepare(
        `SELECT kind, page, SUM(total) AS total FROM clicks WHERE day >= ?1
         GROUP BY kind, page ORDER BY total DESC LIMIT 100`,
      )
      .bind(since),
  );
}
