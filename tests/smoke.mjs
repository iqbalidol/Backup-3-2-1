/* Browser smoke test (no dependencies): drives headless Edge over raw CDP.
   Run: node tests/smoke.mjs
   Set VAULT_BROWSER to a Chromium/Edge/Chrome executable if it is not found automatically. */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (urlPath === '/') urlPath = '/index.html';
      const file = path.join(ROOT, urlPath);
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function findBrowser() {
  const candidates = [
    process.env.VAULT_BROWSER,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  return candidates.find(p => fs.existsSync(p)) || null;
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, timeoutMs = 15000, label = 'condition') {
  const start = Date.now();
  let lastErr;
  while (Date.now() - start < timeoutMs) {
    try { const v = await fn(); if (v) return v; } catch (e) { lastErr = e; }
    await sleep(100);
  }
  throw new Error('Timed out waiting for ' + label + (lastErr ? ': ' + lastErr.message : ''));
}

class CDP {
  constructor(wsUrl) {
    this.id = 0;
    this.pending = new Map();
    this.listeners = [];
    this.ws = new WebSocket(wsUrl);
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
      } else if (msg.method) {
        this.listeners.forEach(fn => fn(msg));
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }
  on(fn) { this.listeners.push(fn); }
  close() { try { this.ws.close(); } catch (e) {} }
}

async function main() {
  const { server, port } = await startServer();
  const browserPath = findBrowser();
  if (!browserPath) throw new Error('No Edge/Chrome executable found. Set VAULT_BROWSER.');
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-smoke-'));
  const proc = spawn(browserPath, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--mute-audio',
    '--user-data-dir=' + userDir, '--remote-debugging-port=0', 'about:blank',
  ], { stdio: 'ignore' });

  let cdp;
  const results = [];
  const check = (name, cond, detail = '') => {
    results.push({ name, ok: !!cond, detail });
    console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' — ' + detail));
  };

  try {
    const portFile = path.join(userDir, 'DevToolsActivePort');
    const devtoolsPort = await waitFor(() => {
      if (!fs.existsSync(portFile)) return null;
      const lines = fs.readFileSync(portFile, 'utf8').split(/\r?\n/).filter(Boolean);
      return lines[0] ? Number(lines[0]) : null;
    }, 15000, 'DevToolsActivePort');
    const version = await waitFor(async () => {
      const r = await fetch(`http://127.0.0.1:${devtoolsPort}/json/version`);
      return r.ok ? r.json() : null;
    }, 10000, 'CDP /json/version');

    cdp = new CDP(version.webSocketDebuggerUrl);
    await cdp.ready;
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    const send = (m, p) => cdp.send(m, p, sessionId);

    const exceptions = [];
    cdp.on((msg) => {
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        exceptions.push((d.exception && d.exception.description) || d.text);
      }
    });
    await send('Runtime.enable');
    await send('Page.enable');

    const evalJs = async (expression) => {
      const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (res.exceptionDetails) {
        const d = res.exceptionDetails;
        throw new Error('Page exception: ' + ((d.exception && d.exception.description) || d.text));
      }
      return res.result.value;
    };
    const pressKey = async (key, code, keyCode) => {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
    };
    const waitApp = () => waitFor(() => evalJs(`document.readyState === 'complete' && typeof save === 'function' && typeof window.VaultCore === 'object'`), 15000, 'app boot');
    const url = `http://127.0.0.1:${port}/index.html#/bookmarks`;

    await send('Page.navigate', { url });
    await waitApp();
    await evalJs(`localStorage.clear(); location.reload(); true`);
    await waitFor(() => evalJs(`document.readyState === 'complete' && typeof save === 'function'`), 15000, 'app reload');
    await sleep(150);

    // 1. boot + seed data + export reminder
    const boot = await evalJs(`({ rows: document.querySelectorAll('#assetRows tr').length, reminder: !document.querySelector('#exportReminder').hidden, hasCore: !!window.VaultCore })`);
    check('boot: app renders seeded assets', boot.rows > 0, JSON.stringify(boot));
    check('boot: export reminder visible when never exported', boot.reminder === true, JSON.stringify(boot));
    check('boot: no uncaught exceptions', exceptions.length === 0, exceptions.join(' | '));

    // 2. asset modal tag chips with comma (+ space) commit
    const chips = await evalJs(`(() => {
      const addBtn = document.querySelector('#addBtn');
      addBtn.focus();
      addBtn.click();
      const inertOpen = document.querySelector('.app').inert === true;
      const title = document.querySelector('#aTitle');
      title.value = 'Smoke chip';
      title.dispatchEvent(new Event('input', { bubbles: true }));
      const inp = document.querySelector('#aTags');
      inp.focus();
      inp.value = 'foto, ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      const afterFirst = [...document.querySelectorAll('#aTagChips .tag-chip')].map(c => c.dataset.tag);
      const inputAfterFirst = inp.value;
      inp.value = '2024, pribadi';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      const afterSecond = [...document.querySelectorAll('#aTagChips .tag-chip')].map(c => c.dataset.tag);
      const leftover = inp.value;
      document.querySelector('#assetForm').requestSubmit();
      const created = data.assets.find(a => a.title === 'Smoke chip');
      const saved = JSON.parse(localStorage.getItem('vault.v4')).assets.find(a => a.title === 'Smoke chip');
      const modalClosed = document.querySelector('#assetModalBackdrop').hidden === true;
      const inertClosed = document.querySelector('.app').inert === false;
      return { inertOpen, afterFirst, inputAfterFirst, afterSecond, leftover, tags: created && created.tags, savedTags: saved && saved.tags, modalClosed, inertClosed };
    })()`);
    check('chips: comma + space commits first tag and clears input', chips.afterFirst.length === 1 && chips.afterFirst[0] === 'foto' && chips.inputAfterFirst === '', JSON.stringify(chips));
    check('chips: second comma commits next tag, leftover stays as text', chips.afterSecond.join(',') === 'foto,2024' && chips.leftover === 'pribadi', JSON.stringify(chips));
    check('chips: submit saves committed chips + leftover text', (chips.tags || []).join(',') === 'foto,2024,pribadi' && (chips.savedTags || []).join(',') === 'foto,2024,pribadi', JSON.stringify(chips));
    check('modal: background inert while open and released on close', chips.inertOpen === true && chips.modalClosed === true && chips.inertClosed === true, JSON.stringify(chips));

    // 3. focus trap: Tab from last button wraps to first focusable, Escape closes and restores focus
    const trap = await evalJs(`(() => {
      const addBtn = document.querySelector('#addBtn');
      addBtn.focus();
      addBtn.click();
      const panel = document.querySelector('#assetModalBackdrop .modal');
      const buttons = [...panel.querySelectorAll('button')];
      buttons[buttons.length - 1].focus();
      return { last: document.activeElement.textContent.trim() };
    })()`);
    await pressKey('Tab', 'Tab', 9);
    const trapped = await evalJs(`({ id: document.activeElement.id, inside: document.querySelector('#assetModalBackdrop').contains(document.activeElement) })`);
    check('modal: Tab wraps inside dialog', trapped.inside === true && trapped.id === 'aTitle', JSON.stringify({ trap, trapped }));
    await pressKey('Escape', 'Escape', 27);
    const escaped = await evalJs(`({ closed: document.querySelector('#assetModalBackdrop').hidden, inert: document.querySelector('.app').inert, focus: document.activeElement && document.activeElement.id })`);
    check('modal: Escape closes and restores focus to trigger', escaped.closed === true && escaped.inert === false && escaped.focus === 'addBtn', JSON.stringify(escaped));

    // 4. detail modal unified chip editor + verification
    const detail = await evalJs(`(() => {
      const a = data.assets.find(x => x.title === 'Smoke chip');
      a.copies = [{ locationId: 's_t7', role: 'primary', path: 'D:\\\\Smoke' }];
      save();
      openDetail(a.id);
      document.querySelector('#detailTagsDisplay').click();
      const boxOpen = document.querySelector('#detailTagBox').hidden === false;
      const inp = document.querySelector('#detailTags');
      inp.focus();
      inp.value = 'baru, ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      const chips = [...document.querySelectorAll('#detailTagChips .tag-chip')].map(c => c.dataset.tag);
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      const boxClosed = document.querySelector('#detailTagBox').hidden === true;
      const savedTags = JSON.parse(localStorage.getItem('vault.v4')).assets.find(x => x.id === a.id).tags;
      const detailChips = [...document.querySelectorAll('#detailTagsDisplay .tag')].map(c => c.textContent);
      return { boxOpen, chips, boxClosed, savedTags, detailChips };
    })()`);
    check('detail tags: chip commit + Enter saves tags', detail.boxOpen && detail.chips.includes('baru') && detail.boxClosed && detail.savedTags.includes('baru') && detail.detailChips.includes('baru'), JSON.stringify(detail));

    const verify = await evalJs(`(() => {
      const a = data.assets.find(x => x.title === 'Smoke chip');
      document.querySelector('[data-action="verify-ok"]').click();
      const copy = data.assets.find(x => x.id === a.id).copies[0];
      const statusOk = copy.verifyStatus;
      const hasDate = !!copy.lastVerifiedAt;
      const okShown = !!document.querySelector('.verify-state.ok');
      document.querySelector('[data-action="verify-fail"]').click();
      const failedCopy = data.assets.find(x => x.id === a.id).copies[0];
      const failedShown = !!document.querySelector('.verify-state.failed');
      return { statusOk, hasDate, okShown, failedStatus: failedCopy.verifyStatus, failedShown };
    })()`);
    check('verify: mark ok/failed updates copy + UI', verify.statusOk === 'ok' && verify.hasDate && verify.okShown && verify.failedStatus === 'failed' && verify.failedShown, JSON.stringify(verify));

    // 5. storage failure domain
    const domain = await evalJs(`(() => {
      closeDetail();
      openStorageModal('s_t7');
      const inp = document.querySelector('#smDomain');
      inp.value = 'PC rumah';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#storageForm').requestSubmit();
      const s = data.storage.find(x => x.id === 's_t7');
      const saved = JSON.parse(localStorage.getItem('vault.v4')).storage.find(x => x.id === 's_t7');
      return { domain: s && s.domain, saved: saved && saved.domain };
    })()`);
    check('storage: failure domain saved', domain.domain === 'PC rumah' && domain.saved === 'PC rumah', JSON.stringify(domain));

    // 6. import snapshot + restore
    const snapshot = await evalJs(`(() => {
      const beforeCount = data.assets.length;
      const beforeTitles = data.assets.map(a => a.title).join('|');
      pendingImportData = normalizeState({ version: 4, storage: [{ id: 'si', name: 'Import S', type: 'hdd', path: 'Z:\\\\' }], assets: [{ id: 'ai', title: 'Imported', tags: [], copies: [] }], trash: [] });
      importMode = 'replace';
      document.querySelector('#importConfirmDoBtn').click();
      const afterImport = data.assets.map(a => a.title).join('|');
      const snapSaved = !!readSnapshot();
      const btnVisible = document.querySelector('#restoreSnapshotBtn').hidden === false;
      window.confirm = () => true;
      document.querySelector('#restoreSnapshotBtn').click();
      const afterRestore = data.assets.map(a => a.title).join('|');
      return { beforeCount, beforeTitles, afterImport, snapSaved, btnVisible, afterRestore };
    })()`);
    check('import: replace saves a pre-import snapshot', snapshot.afterImport === 'Imported' && snapshot.snapSaved === true && snapshot.btnVisible === true, JSON.stringify(snapshot));
    check('import: restore snapshot brings data back', snapshot.afterRestore === snapshot.beforeTitles, JSON.stringify(snapshot));

    // 7. save failure shows a toast instead of failing silently
    const saveFail = await evalJs(`(() => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function () { throw new Error('quota'); };
      save();
      Storage.prototype.setItem = orig;
      const toasts = [...document.querySelectorAll('.toast.error')].map(x => x.textContent);
      return { toasts };
    })()`);
    check('save: localStorage failure surfaces an error toast', saveFail.toasts.length > 0 && saveFail.toasts[0].trim().length > 0, JSON.stringify(saveFail));

    // 8. tag manager: rename a tag across every asset
    const tags = await evalJs(`(() => {
      document.querySelector('#manageTagsBtn').click();
      const rows = [...document.querySelectorAll('#tagManagerList .tag-manager-row')];
      const row = rows.find(r => r.dataset.tag === 'foto');
      const before = row ? row.dataset.tag : null;
      row.querySelector('[data-tag-action="rename"]').click();
      const input = row.querySelector('.tag-manager-input');
      input.value = 'foto-baru';
      row.querySelector('[data-tag-action="save"]').click();
      const after = data.assets.flatMap(a => a.tags || []).filter(t => t === 'foto-baru').length;
      const oldLeft = data.assets.flatMap(a => a.tags || []).filter(t => t === 'foto').length;
      const filterHas = [...document.querySelectorAll('#tagFilter option')].some(o => o.value === 'foto-baru');
      document.querySelector('#tagModalClose').click();
      return { before, after, oldLeft, filterHas };
    })()`);
    check('tags: rename updates every asset + filter', tags.before === 'foto' && tags.after > 0 && tags.oldLeft === 0 && tags.filterHas, JSON.stringify(tags));

    // 9. bulk verify: select an asset, mark all copies verified
    const bulkVerify = await evalJs(`(() => {
      const a = data.assets.find(x => x.title === 'Foto liburan Bali 2024');
      selection.bookmarks.add(a.id);
      renderAssets();
      document.querySelector('[data-action="bulk-verify"]').click();
      const copies = data.assets.find(x => x.id === a.id).copies;
      return { n: copies.length, allOk: copies.every(c => c.verifyStatus === 'ok' && c.lastVerifiedAt), undoToast: !!document.querySelector('.toast-action') };
    })()`);
    check('bulk: mark verified sets every copy verified', bulkVerify.n > 0 && bulkVerify.allOk && bulkVerify.undoToast, JSON.stringify(bulkVerify));

    // 10. undo: bulk archive then undo restores it
    const undo = await evalJs(`(() => {
      const a = data.assets.find(x => x.title === 'Foto liburan Bali 2024');
      selection.bookmarks.add(a.id);
      renderAssets();
      document.querySelector('[data-action="bulk-archive"]').click();
      const archived = data.assets.find(x => x.id === a.id).archived;
      const btn = document.querySelector('.toast-action');
      btn.click();
      const restored = data.assets.find(x => x.id === a.id).archived;
      return { archived, restored };
    })()`);
    check('undo: bulk archive is reversible from the toast', undo.archived === true && undo.restored === false, JSON.stringify(undo));

    // 11. CSV export contains a header and one row per copy
    const csv = await evalJs(`(async () => {
      const orig = URL.createObjectURL;
      let blob = null;
      URL.createObjectURL = (b) => { blob = b; return 'blob:test'; };
      document.querySelector('#exportCsvBtn2').click();
      URL.createObjectURL = orig;
      const text = blob ? await blob.text() : '';
      const lines = text.replace(/^\\uFEFF/, '').split(/\\r?\\n/).filter(Boolean);
      return { lines: lines.length, header: lines[0], hasAsset: lines.some(l => l.includes('Foto liburan Bali 2024')) };
    })()`);
    check('csv: export writes header + one row per copy', csv.lines > 1 && /Aset|Asset/.test(csv.header) && csv.hasAsset, JSON.stringify(csv));

    // 12. command palette: Ctrl+K opens, filters, Enter opens an asset
    const palette = await evalJs(`(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }));
      const open = !document.querySelector('#paletteBackdrop').hidden;
      const focused = document.activeElement.id === 'paletteInput';
      const inp = document.querySelector('#paletteInput');
      inp.value = 'liburan';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      const labels = [...document.querySelectorAll('#paletteList .palette-label')].map(x => x.textContent);
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      const detailShown = !document.querySelector('#detailBackdrop').hidden;
      const detailTitle = document.querySelector('#detailTitle').textContent;
      closeDetail();
      return { open, focused, labels, detailShown, detailTitle };
    })()`);
    check('palette: Ctrl+K opens, filters and Enter opens the asset', palette.open && palette.focused && palette.labels.length === 1 && palette.labels[0].includes('liburan') && palette.detailShown && palette.detailTitle.includes('liburan'), JSON.stringify(palette));

    // 13. i18n: mobile data-label follows the selected language
    const labelsI18n = await evalJs(`(() => {
      setLang('en');
      renderAssets();
      const nameLabel = document.querySelector('#assetRows td.cell-name').dataset.label;
      const selectLabel = document.querySelector('#assetRows td.select-col').dataset.label;
      setLang('id');
      return { nameLabel, selectLabel };
    })()`);
    check('i18n: table data-labels translate', labelsI18n.nameLabel === 'Asset name' && labelsI18n.selectLabel === 'Select', JSON.stringify(labelsI18n));

    // 14. storage usage estimate is rendered
    const usage = await evalJs(`(async () => {
      await new Promise(r => setTimeout(r, 100));
      return { text: document.querySelector('#storageUsage').textContent };
    })()`);
    check('settings: local storage usage is shown', usage.text && usage.text !== '—' && /B|KB|MB|GB/.test(usage.text), JSON.stringify(usage));

    // 15. name column alignment for wrapped titles (table view)
    const align = await evalJs(`(() => {
      closeDetail(); closeAssetModal();
      if (location.hash !== '#/bookmarks') location.hash = '#/bookmarks';
      setViewMode('details');
      const first = data.assets.find(a => !a.archived);
      const keepTitle = first.title;
      first.title = 'Judul aset yang sangat panjang sekali agar terbungkus menjadi beberapa baris di kolom nama aset';
      renderAssets();
      const links = [...document.querySelectorAll('#assetRows td.cell-name .card-link')];
      const cs = links[0] ? getComputedStyle(links[0]) : null;
      const lefts = [...new Set(links.map(l => Math.round(l.getBoundingClientRect().left)))];
      const out = { display: cs && cs.display, textAlign: cs && cs.textAlign, lefts };
      first.title = keepTitle;
      renderAssets();
      return out;
    })()`);
    check('table name column: titles are left aligned and share one left edge', align.display !== 'inline-flex' && align.textAlign === 'left' && align.lefts.length === 1, JSON.stringify(align));

    // 9. no console exceptions along the way
    check('runtime: no uncaught exceptions during smoke flow', exceptions.length === 0, exceptions.join(' | '));

    const failed = results.filter(r => !r.ok);
    console.log(`\n${results.length - failed.length}/${results.length} smoke checks passed`);
    if (failed.length) process.exitCode = 1;
  } finally {
    try { cdp && cdp.close(); } catch (e) {}
    try { proc.kill(); } catch (e) {}
    try { server.close(); } catch (e) {}
    try { fs.rmSync(userDir, { recursive: true, force: true }); } catch (e) {}
  }
}

main().catch((err) => { console.error('SMOKE ERROR:', err.message); process.exitCode = 1; });
