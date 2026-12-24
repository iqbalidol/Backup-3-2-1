/* Vault pure data core (no DOM) — shared by app.js in the browser and the node tests in tests/. */
(function (root) {
const TYPES = ['cloud', 'hdd', 'ssd', 'sdcard', 'nas', 'object', 'tape', 'optical', 'other'];
const ROLES = ['primary', 'secondary', 'offsite'];
const TYPE_LABEL = { cloud: 'Cloud drive', hdd: 'HDD', ssd: 'SSD', sdcard: 'SD Card', nas: 'NAS', object: 'Object Storage', tape: 'Magnetic Tape', optical: 'Optical Disc', other: 'Lainnya' };

function uid() { return 'a_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
function sid() { return 's_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
function now() { return new Date().toISOString(); }

function parseTags(value) {
  const list = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(list.map(s => String(s).trim()).filter(Boolean))];
}

function generalPath(type, path) {
  const p = String(path || '').trim();
  if (!p) return '';
  if (type === 'cloud') {
    try { return new URL(p).origin; } catch (e) { return p; }
  }
  const m = /^([A-Za-z]:\\)/.exec(p);
  if (m) return m[1];
  return p;
}

function emptyState() { return { version: 4, storage: [], assets: [], trash: [] }; }

function migrateV2(arr) {
  const t = now();
  const storage = [];
  const byKey = new Map();
  const assets = [];
  for (const a of (Array.isArray(arr) ? arr : [])) {
    if (!a || typeof a !== 'object') continue;
    const copies = [];
    const seen = new Set();
    for (const l of (Array.isArray(a.locations) ? a.locations : [])) {
      if (!l || typeof l !== 'object') continue;
      const type = TYPES.includes(l.type) ? l.type : 'other';
      const name = String(l.provider || '').trim() || TYPE_LABEL[type];
      const oldPath = String(l.path || '').trim();
      const general = generalPath(type, oldPath);
      const key = `${type}|${name.toLowerCase()}|${general.toLowerCase()}`;
      let s = byKey.get(key);
      if (!s) {
        s = { id: sid(), name, type, path: general, domain: '', note: '', createdAt: t, updatedAt: t };
        byKey.set(key, s);
        storage.push(s);
      }
      if (seen.has(s.id)) continue;
      seen.add(s.id);
      copies.push({ locationId: s.id, role: ROLES.includes(l.role) ? l.role : 'primary', path: oldPath, lastVerifiedAt: '', verifyStatus: '' });
    }
    assets.push({
      id: String(a.id || uid()),
      title: String(a.title || '').trim() || 'Tanpa judul',
      tags: Array.isArray(a.tags) ? a.tags.map(x => String(x).trim()).filter(Boolean) : [],
      notes: String(a.notes || ''),
      archived: !!a.archived,
      createdAt: a.createdAt || t,
      updatedAt: a.updatedAt || a.createdAt || t,
      copies,
    });
  }
  return { version: 4, storage, assets, trash: [] };
}

function normalizeState(obj, opts = {}) {
  if (Array.isArray(obj)) return migrateV2(obj);
  const t = now();
  const st = obj && typeof obj === 'object' ? obj : {};
  const legacy = !!opts.legacy;
  const storageIds = new Set();
  const oldPathById = new Map();
  const storage = (Array.isArray(st.storage) ? st.storage : []).filter(s => s && typeof s === 'object').map(s => {
    let id = String(s.id || '');
    if (!id || storageIds.has(id)) id = sid();
    storageIds.add(id);
    const type = TYPES.includes(s.type) ? s.type : 'other';
    const oldPath = String(s.path || '').trim();
    oldPathById.set(id, oldPath);
    return {
      id,
      name: String(s.name || '').trim() || 'Tanpa nama',
      type,
      path: legacy ? generalPath(type, oldPath) : oldPath,
      domain: String(s.domain || '').trim(),
      note: String(s.note || '').trim(),
      createdAt: s.createdAt || t,
      updatedAt: s.updatedAt || t,
    };
  });
  const assetIds = new Set();
  const assets = (Array.isArray(st.assets) ? st.assets : []).filter(a => a && typeof a === 'object').map(a => {
    let id = String(a.id || '');
    if (!id || assetIds.has(id)) id = uid();
    assetIds.add(id);
    const copies = [];
    const seen = new Set();
    for (const c of (Array.isArray(a.copies) ? a.copies : [])) {
      if (!c || typeof c !== 'object') continue;
      const locationId = String(c.locationId || '');
      if (!storageIds.has(locationId) || seen.has(locationId)) continue;
      seen.add(locationId);
      const copyPath = String(c.path ?? '').trim() || (legacy ? (oldPathById.get(locationId) || '') : '');
      const verifiedAt = typeof c.lastVerifiedAt === 'string' && !isNaN(Date.parse(c.lastVerifiedAt)) ? c.lastVerifiedAt : '';
      const verifyStatus = c.verifyStatus === 'ok' || c.verifyStatus === 'failed' ? c.verifyStatus : '';
      copies.push({ locationId, role: ROLES.includes(c.role) ? c.role : 'primary', path: copyPath, lastVerifiedAt: verifiedAt, verifyStatus });
    }
    return {
      id,
      title: String(a.title || '').trim() || 'Tanpa judul',
      tags: Array.isArray(a.tags) ? a.tags.map(x => String(x).trim()).filter(Boolean) : [],
      notes: String(a.notes || ''),
      archived: !!a.archived,
      createdAt: a.createdAt || t,
      updatedAt: a.updatedAt || a.createdAt || t,
      copies,
    };
  });
  const trash = (Array.isArray(st.trash) ? st.trash : []).filter(e => e && typeof e === 'object' && (e.kind === 'asset' || e.kind === 'storage')).map(e => ({ kind: e.kind, id: String(e.id || ''), trashedAt: e.trashedAt || t, name: String(e.name || ''), payload: e.payload && typeof e.payload === 'object' ? e.payload : null }));
  return { version: 4, storage, assets, trash };
}

function migrateV3(obj) {
  return normalizeState(obj, { legacy: true });
}

function mergeData(existing, incoming) {
  const sMap = new Map();
  (existing.storage || []).forEach(s => sMap.set(s.id, s));
  (incoming.storage || []).forEach(s => sMap.set(s.id, s));
  const assetsMap = new Map();
  (existing.assets || []).forEach(a => assetsMap.set(a.id, a));
  (incoming.assets || []).forEach(a => assetsMap.set(a.id, a));
  return { version: 4, storage: Array.from(sMap.values()), assets: Array.from(assetsMap.values()), trash: (existing.trash || []) };
}

function normPathKey(p) {
  let s = String(p || '').trim().toLowerCase().split(String.fromCharCode(92)).join('/');
  while (s.includes('//')) s = s.split('//').join('/');
  while (s.length > 1 && s.endsWith('/')) s = s.slice(0, -1);
  return s;
}

/* copies: resolved copies [{ type, role, path, domain }] — only copies with a non-empty path count toward 3-2-1 */
function complianceFor(copies) {
  const list = Array.isArray(copies) ? copies : [];
  const valid = list.filter(c => String(c.path || '').trim());
  const media = new Set(valid.map(c => c.type)).size;
  const hasOffsite = valid.some(c => c.role === 'offsite');
  const domains = valid.map(c => String(c.domain || '').trim().toLowerCase()).filter(Boolean);
  const domainConflict = new Set(domains).size !== domains.length;
  return {
    n: valid.length,
    totalCopies: list.length,
    emptyPathCount: list.length - valid.length,
    media,
    hasOffsite,
    domainConflict,
    ok: valid.length >= 3 && media >= 2 && hasOffsite && !domainConflict,
  };
}

const VaultCore = { TYPES, ROLES, TYPE_LABEL, uid, sid, now, parseTags, generalPath, emptyState, migrateV2, normalizeState, migrateV3, mergeData, normPathKey, complianceFor };
if (root) root.VaultCore = VaultCore;
if (typeof module !== 'undefined' && module.exports) module.exports = VaultCore;
})(typeof window !== 'undefined' ? window : globalThis);
