import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareImage } from '../src/lib/share-image.js';

test('link previews use the full-size cover, or nothing when an issue has none', () => {
  const full = 'https://substack-post-media.s3.amazonaws.com/public/images/a_1024x1024.png';
  assert.equal(shareImage(`https://substackcdn.com/image/fetch/w_256/${encodeURIComponent(full)}`), full);
  assert.equal(shareImage('https://example.com/cover.png'), 'https://example.com/cover.png');
  assert.equal(shareImage(null), null);
});
