import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gearing, charging } from '../src/lib/calc.js';
import { clickKind, parseClick } from '../src/lib/clicks.js';
import { isAdmin } from '../src/lib/auth.js';

const basic = (password) => `Basic ${Buffer.from(`admin:${password}`).toString('base64')}`;

test('admin needs the exact password, and a long enough one must be set', async () => {
  const password = 'a-long-test-password';
  assert.equal(await isAdmin(basic(password), password), true);
  assert.equal(await isAdmin(basic('wrong'), password), false);
  assert.equal(await isAdmin(null, password), false);
  assert.equal(await isAdmin('Basic %%%', password), false);
  assert.equal(await isAdmin(basic(''), ''), false);
  assert.equal(await isAdmin(basic('short'), 'short'), false);
});

test('gearing and charging estimates', () => {
  const g = gearing({ speedKmh: 120, width: 235, aspect: 45, rim: 18, ratio: 9, torqueNm: 350, efficiency: 95 });
  assert.equal(Math.round(g.motorRpm), 8568);
  assert.equal(Math.round(g.wheelTorque), 2993);
  const c = charging({ capacityKwh: 75, fromPercent: 10, toPercent: 80, chargerKw: 250, vehicleKw: 170, averagePercent: 70 });
  assert.equal(Math.round(c.minutes), 26);
  assert.equal(charging({ capacityKwh: 75, fromPercent: 80, toPercent: 10, chargerKw: 50, vehicleKw: 50, averagePercent: 70 }), null);
});

test('only known click types and plain paths are counted', () => {
  assert.equal(clickKind('https://evengineeringnexus.substack.com/subscribe'), 'subscribe');
  assert.equal(clickKind('https://evengineeringnexus.substack.com/p/x'), 'substack');
  assert.equal(clickKind('https://evil.example/www.youtube.com'), null);
  assert.deepEqual(parseClick('{"kind":"youtube","page":"/videos"}'), { kind: 'youtube', page: '/videos' });
  assert.equal(parseClick('{"kind":"other","page":"/"}'), null);
  assert.equal(parseClick('{"kind":"youtube","page":"<script>"}'), null);
  assert.equal(parseClick('nonsense'), null);
});
