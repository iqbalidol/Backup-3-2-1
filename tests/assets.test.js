/* Asset/deployment invariants: no dead scripts, the fixed core wiring, and a fresh SW cache.
   Run: node --test tests/assets.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

test('index.html loads the IIFE core (vault-core.js), not the old core.js', () => {
  assert.match(indexHtml, /assets\/vault-core\.js/);
  assert.doesNotMatch(indexHtml, /assets\/core\.js/);
  assert.ok(!fs.existsSync(path.join(ROOT, 'assets', 'core.js')), 'old core.js must be gone');
});

test('index.html does not load the unused charts.js', () => {
  assert.doesNotMatch(indexHtml, /charts\.js/);
  assert.ok(!fs.existsSync(path.join(ROOT, 'assets', 'charts.js')), 'dead charts.js should be removed');
});

test('service worker caches vault-core.js and no charts.js', () => {
  assert.match(swJs, /assets\/vault-core\.js/);
  assert.doesNotMatch(swJs, /charts\.js/);
  const m = swJs.match(/const CACHE = '([^']+)'/);
  assert.ok(m && m[1], 'SW must declare a CACHE name');
});

test('service worker cache name is bumped past the poisoned v24/v26 versions', () => {
  const m = swJs.match(/const CACHE = 'vault-v(\d+)'/);
  assert.ok(m, 'cache name should follow vault-vN');
  assert.ok(Number(m[1]) >= 27, 'cache version bumped after the asset changes');
});

test('index.html self-heal is present and guarded', () => {
  assert.match(indexHtml, /vault\.selfHeal/);
  assert.match(indexHtml, /getRegistrations/);
  assert.match(indexHtml, /caches\.delete/);
});
