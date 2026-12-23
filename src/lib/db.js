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
  return found.map((row) => ({
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    url: row.url,
    image: row.image,
    date: row.published_at,
    stories: JSON.parse(row.stories),
    number: row.number ? JSON.parse(row.number) : null,
    topics: row.topics ? row.topics.split(',') : [],
  }));
}

/** Map of topic slug to number of issues. */
export async function countTopics(db) {
  const found = await rows(db.prepare('SELECT topic, COUNT(*) AS total FROM issue_topics GROUP BY topic'));
  return new Map(found.map((row) => [row.topic, row.total]));
}
