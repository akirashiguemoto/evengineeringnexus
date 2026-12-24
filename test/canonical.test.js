import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalUrl } from '../src/lib/canonical.js';

test('the short domain and plain http go to https www, keeping path and query', () => {
  const to = 'https://www.evengineeringnexus.com/search?q=a';
  assert.equal(canonicalUrl('https://evengineeringnexus.com/search?q=a'), to);
  assert.equal(canonicalUrl('http://www.evengineeringnexus.com/search?q=a'), to);
});

test('the canonical address and other hosts are left alone', () => {
  assert.equal(canonicalUrl('https://www.evengineeringnexus.com/'), null);
  assert.equal(canonicalUrl('http://localhost:4321/'), null);
});
