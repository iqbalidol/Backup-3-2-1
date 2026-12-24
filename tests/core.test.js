/* Unit tests for the pure data core (no DOM, no dependencies). Run: node --test tests/core.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../assets/vault-core.js');

test('parseTags: splits on comma, trims, dedupes and drops empty pieces', () => {
  assert.deepEqual(core.parseTags('foto, 2024, pribadi'), ['foto', '2024', 'pribadi']);
  assert.deepEqual(core.parseTags(' foto ,foto, , 2024 '), ['foto', '2024']);
  assert.deepEqual(core.parseTags(['a', ' b ', 'a', '']), ['a', 'b']);
  assert.deepEqual(core.parseTags(''), []);
  assert.deepEqual(core.parseTags(null), []);
});

test('generalPath: cloud keeps origin, windows drive keeps drive root, else as-is', () => {
  assert.equal(core.generalPath('cloud', 'https://drive.google.com/drive/folders/abc'), 'https://drive.google.com');
  assert.equal(core.generalPath('cloud', 'not a url'), 'not a url');
  assert.equal(core.generalPath('hdd', 'D:\\Backup\\Foto'), 'D:\\');
  assert.equal(core.generalPath('nas', '\\\\nas\\share\\folder'), '\\\\nas\\share\\folder');
  assert.equal(core.generalPath('ssd', ''), '');
});

test('normalizeState: v4 keeps storage domain and copy verification fields', () => {
  const out = core.normalizeState({
    version: 4,
    storage: [{ id: 's1', name: ' Drive ', type: 'cloud', path: ' https://drive.google.com ', domain: ' Google Drive · akun pribadi ', note: ' n ' }],
    assets: [{
      id: 'a1', title: ' Thesis ', tags: ['college', 'college'], notes: 'n', archived: false,
      copies: [
        { locationId: 's1', role: 'offsite', path: ' https://drive.google.com/x ', lastVerifiedAt: '2026-01-01T00:00:00.000Z', verifyStatus: 'ok' },
        { locationId: 's1', role: 'primary', path: 'dup-same-storage-dropped' },
      ],
    }],
    trash: [],
  });
  assert.equal(out.version, 4);
  assert.deepEqual(out.storage[0], {
    id: 's1', name: 'Drive', type: 'cloud', path: 'https://drive.google.com',
    domain: 'Google Drive · akun pribadi', note: 'n',
    createdAt: out.storage[0].createdAt, updatedAt: out.storage[0].updatedAt,
  });
  assert.equal(out.assets[0].title, 'Thesis');
  assert.deepEqual(out.assets[0].tags, ['college', 'college']);
  assert.equal(out.assets[0].copies.length, 1);
  assert.deepEqual(out.assets[0].copies[0], {
    locationId: 's1', role: 'offsite', path: 'https://drive.google.com/x',
    lastVerifiedAt: '2026-01-01T00:00:00.000Z', verifyStatus: 'ok',
  });
});

test('normalizeState: unknown storage refs are dropped, invalid verification values cleared', () => {
  const out = core.normalizeState({
    version: 4,
    storage: [{ id: 's1', name: 'A', type: 'hdd', path: 'E:\\' }],
    assets: [{
      id: 'a1', title: 'T', copies: [
        { locationId: 'missing', role: 'primary', path: 'x' },
        { locationId: 's1', role: 'weird', path: 'p', lastVerifiedAt: 'not-a-date', verifyStatus: 'maybe' },
      ],
    }],
  });
  assert.equal(out.assets[0].copies.length, 1);
  assert.deepEqual(out.assets[0].copies[0], {
    locationId: 's1', role: 'primary', path: 'p', lastVerifiedAt: '', verifyStatus: '',
  });
});

test('normalizeState: duplicate storage/asset ids are replaced and invalid types fall back', () => {
  const out = core.normalizeState({
    version: 4,
    storage: [
      { id: 'same', name: 'A', type: 'made-up', path: 'E:\\' },
      { id: 'same', name: 'B', type: 'ssd', path: 'F:\\' },
    ],
    assets: [{ id: 'a', title: '' }, { id: 'a', title: 'Second' }],
  });
  assert.notEqual(out.storage[0].id, out.storage[1].id);
  assert.equal(out.storage[0].type, 'other');
  assert.equal(out.storage[1].type, 'ssd');
  assert.notEqual(out.assets[0].id, out.assets[1].id);
  assert.equal(out.assets[0].title, 'Tanpa judul');
});

test('migrateV3: legacy flag turns general storage path into drive root / origin', () => {
  const out = core.migrateV3({
    version: 3,
    storage: [
      { id: 's1', name: 'Drive', type: 'cloud', path: 'https://drive.google.com/drive/folders/abc' },
      { id: 's2', name: 'Disk', type: 'hdd', path: 'D:\\Backup\\Foto' },
    ],
    assets: [{ id: 'a1', title: 'A', locations: [] }],
  });
  assert.equal(out.storage[0].path, 'https://drive.google.com');
  assert.equal(out.storage[1].path, 'D:\\');
});

test('migrateV3: copy path falls back to legacy storage path when empty', () => {
  const out = core.migrateV3({
    version: 3,
    storage: [{ id: 's1', name: 'Disk', type: 'hdd', path: 'D:\\Backup\\Foto' }],
    assets: [{ id: 'a1', title: 'A', copies: [{ locationId: 's1', role: 'primary', path: '' }] }],
  });
  assert.equal(out.assets[0].copies[0].path, 'D:\\Backup\\Foto');
});

test('migrateV2: array input builds storages from locations and keeps copy paths', () => {
  const out = core.migrateV2([
    { id: 'a1', title: 'Old', tags: ['x'], locations: [
      { provider: 'Google Drive', type: 'cloud', role: 'primary', path: 'https://drive.google.com/a/b' },
      { provider: 'Google Drive', type: 'cloud', role: 'offsite', path: 'https://drive.google.com/c/d' },
    ] },
  ]);
  assert.equal(out.storage.length, 1);
  assert.equal(out.storage[0].path, 'https://drive.google.com');
  assert.equal(out.assets[0].copies.length, 1);
  assert.equal(out.assets[0].copies[0].path, 'https://drive.google.com/a/b');
  assert.equal(out.assets[0].copies[0].lastVerifiedAt, '');
});

test('mergeData: incoming wins on same ids, existing extras kept, trash preserved', () => {
  const existing = {
    version: 4,
    storage: [{ id: 's1', name: 'Old' }, { id: 's2', name: 'Keep' }],
    assets: [{ id: 'a1', title: 'Old' }, { id: 'a2', title: 'Keep' }],
    trash: [{ kind: 'asset', id: 't1' }],
  };
  const incoming = {
    version: 4,
    storage: [{ id: 's1', name: 'New' }, { id: 's3', name: 'Added' }],
    assets: [{ id: 'a1', title: 'New' }, { id: 'a3', title: 'Added' }],
    trash: [],
  };
  const out = core.mergeData(existing, incoming);
  assert.equal(out.storage.length, 3);
  assert.equal(out.storage.find(s => s.id === 's1').name, 'New');
  assert.equal(out.storage.find(s => s.id === 's2').name, 'Keep');
  assert.equal(out.assets.length, 3);
  assert.equal(out.assets.find(a => a.id === 'a1').title, 'New');
  assert.deepEqual(out.trash, existing.trash);
});

test('normPathKey: lowercases, normalizes slashes, collapses duplicates and trims trailing slash', () => {
  assert.equal(core.normPathKey(' D:\\Backup\\Foto\\ '), 'd:/backup/foto');
  assert.equal(core.normPathKey('D:/Backup//Foto/'), 'd:/backup/foto');
  assert.equal(core.normPathKey('\\\\NAS\\Share'), '/nas/share');
  assert.equal(core.normPathKey(''), '');
});

test('complianceFor: requires 3 copies with paths, 2 media types and 1 offsite', () => {
  const ok = core.complianceFor([
    { type: 'hdd', role: 'primary', path: 'E:\\a', domain: 'PC' },
    { type: 'ssd', role: 'secondary', path: 'F:\\a', domain: 'SSD' },
    { type: 'cloud', role: 'offsite', path: 'https://x/a', domain: 'Drive' },
  ]);
  assert.equal(ok.ok, true);
  assert.equal(ok.n, 3);
  assert.equal(ok.media, 3);
  assert.equal(ok.hasOffsite, true);
  assert.equal(ok.domainConflict, false);
});

test('complianceFor: copies without a path are not counted', () => {
  const c = core.complianceFor([
    { type: 'hdd', role: 'primary', path: 'E:\\a' },
    { type: 'ssd', role: 'secondary', path: '   ' },
    { type: 'cloud', role: 'offsite', path: 'https://x/a' },
  ]);
  assert.equal(c.ok, false);
  assert.equal(c.n, 2);
  assert.equal(c.totalCopies, 3);
  assert.equal(c.emptyPathCount, 1);
  assert.equal(c.media, 2);
});

test('complianceFor: copies sharing one failure domain fail even when counts look healthy', () => {
  const c = core.complianceFor([
    { type: 'cloud', role: 'primary', path: 'https://drive.google.com/a', domain: 'Google Drive · akun pribadi' },
    { type: 'cloud', role: 'secondary', path: 'https://drive.google.com/b', domain: ' google drive · akun pribadi ' },
    { type: 'ssd', role: 'offsite', path: 'F:\\a', domain: 'SSD' },
  ]);
  assert.equal(c.n, 3);
  assert.equal(c.media, 2);
  assert.equal(c.hasOffsite, true);
  assert.equal(c.domainConflict, true);
  assert.equal(c.ok, false);
});

test('complianceFor: blank domains are ignored for domain conflict', () => {
  const c = core.complianceFor([
    { type: 'hdd', role: 'primary', path: 'E:\\a', domain: '' },
    { type: 'ssd', role: 'secondary', path: 'F:\\a', domain: '' },
    { type: 'cloud', role: 'offsite', path: 'https://x/a', domain: '' },
  ]);
  assert.equal(c.domainConflict, false);
  assert.equal(c.ok, true);
});

test('emptyState: version 4 with empty collections', () => {
  assert.deepEqual(core.emptyState(), { version: 4, storage: [], assets: [], trash: [] });
});
