/* Proves the root cause of the "Identifier 'TYPES' has already been declared" SyntaxError
   and that the IIFE fix removes it. core + app are executed in a shared vm realm (the same
   global scope a browser uses): a top-level core.js redeclares TYPES when app.js also binds it.
   The collision is a *parse-time* SyntaxError, so it surfaces before any DOM code runs,
   which is what lets us isolate it from unrelated runtime/DOM errors.
   Run: node --test tests/dupdecl.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const appJs = fs.readFileSync(path.join(ROOT, 'assets', 'app.js'), 'utf8');
const coreJs = fs.readFileSync(path.join(ROOT, 'assets', 'vault-core.js'), 'utf8');

// The old, broken core.js shape: top-level `const TYPES` (no IIFE wrapper).
const BROKEN_CORE = [
  'const TYPES = ["cloud","hdd","ssd","other"];',
  'const ROLES = ["primary","secondary","offsite"];',
  'const TYPE_LABEL = { other: "Other" };',
  'function parseTags() { return []; }',
  'function normalizeState() { return {}; }',
  'function migrateV2() { return {}; }',
  'function migrateV3() { return {}; }',
  'function mergeData() { return {}; }',
  'function normPathKey() { return ""; }',
  'function complianceFor() { return {}; }',
  'function uid() { return "a_"; }',
  'function sid() { return "s_"; }',
  'function now() { return ""; }',
  'function emptyState() { return {}; }',
  'function generalPath() { return ""; }',
  'const VaultCore = { TYPES, ROLES, TYPE_LABEL, uid, sid, now, parseTags, generalPath, emptyState, migrateV2, normalizeState, migrateV3, mergeData, normPathKey, complianceFor };',
  'window.VaultCore = VaultCore;',
].join('\n');

function makeWindow() {
  const w = {
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    navigator: { onLine: true },
    location: { href: 'http://localhost/', hash: '', search: '', replace: () => {}, reload: () => {} },
    setTimeout: () => 0, clearTimeout: () => {},
    Date, Math, JSON, URL: global.URL, Promise, console,
  };
  w.window = w; w.self = w; w.globalThis = w;
  w.document = { readyState: 'complete', addEventListener: () => {}, createElement: () => ({ setAttribute: () => {}, classList: { add: () => {}, remove: () => {} }, appendChild: () => {} }), head: { appendChild: () => {} }, body: { appendChild: () => {} }, querySelector: () => null, querySelectorAll: () => [] };
  w.addEventListener = () => {};
  return w;
}

function loadInRealm(coreSource, appSource) {
  const win = makeWindow();
  const ctx = vm.createContext(win);
  vm.runInContext(coreSource + '\n;' + appSource, ctx, { filename: 'realm' });
  return { ctx, win };
}

// Note: the SyntaxError is thrown from the vm realm, so `err instanceof SyntaxError`
// is false (different global). Match on the error name instead.
function isDupTypes(err) {
  return err && err.name === 'SyntaxError' && /TYPES/.test(err.message) && /already been declared/.test(err.message);
}

test('root cause: a top-level core.js re-declaring TYPES collides with app.js (parse-time SyntaxError)', () => {
  let threw = null;
  try { loadInRealm(BROKEN_CORE, appJs); } catch (e) { threw = e; }
  assert.ok(threw, 'expected the poisoned core to break app.js load');
  assert.ok(isDupTypes(threw), 'expected the duplicate-TYPES SyntaxError, got: ' + (threw && threw.name + ': ' + threw.message));
});

test('fix: the IIFE-wrapped vault-core.js + app.js do NOT throw the duplicate-TYPES error', () => {
  let threw = null;
  try { loadInRealm(coreJs, appJs); } catch (e) { threw = e; }
  assert.ok(!threw || !isDupTypes(threw), 'fixed core must not reproduce the duplicate-TYPES SyntaxError, got: ' + (threw && threw.name + ': ' + threw.message));
});

test('regression guard: vault-core.js must not leak a global TYPES binding (but must expose window.VaultCore)', () => {
  const { ctx, win } = loadInRealm(coreJs, 'void 0');
  assert.equal(ctx.TYPES, undefined, 'core must be IIFE-scoped; a global TYPES would re-trigger the collision');
  assert.ok(win.VaultCore && typeof win.VaultCore.normalizeState === 'function', 'core must still expose a working window.VaultCore');
});
