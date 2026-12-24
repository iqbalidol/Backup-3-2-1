/* Vault app logic - v4: storage keeps the general path, each asset copy keeps its specific path */
const STORAGE_KEY = 'vault.v4';
const TRASH_TTL = 30 * 24 * 60 * 60 * 1000;
const LEGACY_V3_KEY = 'vault.v3';
const LEGACY_V2_KEY = 'vault.v2';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const { TYPES, ROLES, TYPE_LABEL, uid, sid, now, parseTags, emptyState, migrateV2, normalizeState, migrateV3, mergeData, normPathKey, complianceFor } = window.VaultCore;
const ROLE_LABEL = { primary: 'Primary', secondary: 'Secondary', offsite: 'Offsite' };
const TYPE_ICON = {
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6 9.5 4.5 4.5 0 0 0 7 18z" stroke-linejoin="round"/></svg>',
  hdd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 15h.01M11 15h6" stroke-linecap="round"/></svg>',
  ssd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 8h6M9 12h6M9 16h3" stroke-linecap="round"/></svg>',
  other: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.5 1.5M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.5-1.5" stroke-linecap="round"/></svg>',
  sdcard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="5" y="4" width="14" height="16" rx="2"/><rect x="8" y="8" width="8" height="2" rx="1"/><rect x="8" y="13" width="8" height="2" rx="1"/></svg>',
  nas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M7 9h10M7 14h10M7 19h6" stroke-linecap="round"/></svg>',
  object: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6 9.5 4.5 4.5 0 0 0 7 18z" stroke-linejoin="round"/></svg>',
  tape: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="9" width="18" height="6" rx="2"/><path d="M7 12h10" stroke-linecap="round"/></svg>',
  optical: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16" stroke-linecap="round"/></svg>',
};

/* ---------- i18n ---------- */
const I18N = {
  en: {
    'nav.aset': 'Assets', 'nav.lokasi': 'Storage', 'nav.backup': 'Backup 3-2-1', 'nav.arsip': 'Archive', 'nav.pengaturan': 'Settings', 'nav.sampah': 'Trash',
    'group.lokasi': 'Locations', 'group.pengaturan': 'Settings', 'group.sampah': 'Trash',
    'sub.settingsNew': 'Manage your data and preferences', 'settings.cardData': 'Data and backup', 'settings.cardPrefs': 'Preferences', 'settings.cardDev': 'Developer', 'settings.cardDanger': 'Danger zone', 'settings.exportTitle': 'Export all data', 'settings.exportHelpPrefix': 'Last export: ', 'settings.importTitle': 'Import data', 'settings.importHelp': 'Replace or merge from a JSON file', 'settings.viewFormat': 'View format', 'settings.exportBtn': 'Export', 'settings.importBtn': 'Import', 'settings.langTitle': 'Language', 'settings.darkTitle': 'Dark mode', 'settings.loadTitle': 'Load sample data', 'settings.loadHelp': 'Fill 50 dummy assets for testing', 'settings.loadBtn': 'Load', 'settings.deleteTitle': 'Delete all data', 'settings.deleteHelp': 'Permanent. Type DELETE to confirm.', 'settings.deleteBtn': 'Delete', 'settings.footer': 'Data is stored locally on this device. No server.', 'settings.jsonFormatTitle': 'JSON format', 'settings.copy': 'Copy', 'settings.downloadTemplate': 'Download template', 'settings.importPreviewPrefix': 'File contains ', 'settings.importReplace': 'Replace', 'settings.importMerge': 'Merge', 'settings.importConfirmTitle': 'Import data', 'settings.importConfirm': 'Confirm import', 'settings.deleteConfirmTitle': 'Delete all data', 'settings.deleteConfirmText': 'Type DELETE to confirm.', 'settings.deleteConfirmDo': 'Confirm delete', 'settings.exportToast': 'Export successful', 'settings.importToast': 'Import successful', 'settings.deleteToast': 'All data deleted', 'title.settings': 'Settings', 'settings.exportHelp': 'Last export: {date} · {count} assets',
    'settings.importInvalid': 'Invalid JSON file (version must be 4).',
    'settings.importPreview': 'File contains {n} assets, {m} storage locations', 'settings.neverExport': 'Never', 'pager.of': 'of', 'pager.prev': 'Previous', 'pager.next': 'Next', 'pager.prevAria': 'Previous page', 'pager.nextAria': 'Next page', 'm2.copyPathTitle': 'Click to edit path', 'empty.backupNone': 'No assets match this filter.', 'loc.searchPh': 'Search name or path…', 'loc.listTitle': 'Storage location list', 'integrity.title': 'Data integrity check', 'integrity.dupTitle': 'Duplicate title', 'integrity.samePath': 'Same storage & path', 'integrity.dupStorage': 'Storages share this path', 'integrity.tabAll': 'All', 'integrity.showMore': 'Show more', 'view.details': 'Details', 'view.list': 'List', 'view.cards': 'Cards', 'asset.status': 'Status', 'asset.sort': 'Sort', 'card.menu': 'More actions', 'a11y.skip': 'Skip to content', 'badge.healthy': 'Healthy', 'badge.noCopies': 'No copies', 'badge.singleCopy': 'Single copy', 'badge.missingOffsite': 'Missing offsite', 'badge.singleMedia': 'Single media', 'badge.missingCopies': 'Missing copies', 'card.added': 'Added', 'card.edited': 'Edited', 'loc.chipAll': 'All', 'loc.unusedChip': 'Unused', 'loc.viewAssets': 'View assets', 'loc.assetsUnit': 'assets', 'settings.loadConfirm': 'Load 50 sample assets? Current data will be replaced.', 'trash.emptyConfirm': 'Delete all items in trash? This cannot be undone.',
    'brand.workspace': 'Workspace', 'brand.pribadi': 'Personal', 'lang.label': 'Language',
    'aset.nama': 'Asset name', 'aset.salinan': 'Copies', 'aset.penyimpanan': 'Storage', 'aset.tag': 'Tags', 'aset.aksi': 'Actions', 'aset.pilih': 'Select',
    'kpi.total': 'Total assets', 'kpi.patuh': '3-2-1 compliant', 'kpi.belum': 'Incomplete', 'kpi.salinan': 'Total copies',
    'filter.cari': 'Search name, tag, location…', 'filter.tag': 'All tags', 'filter.penyimpanan': 'All storage', 'filter.salinan': 'All copies',
    'action.detail': 'Detail', 'action.arsip': 'Archive', 'action.hapus': 'Delete', 'action.pulihkan': 'Restore', 'action.ubah': 'Edit', 'action.tutup': 'Close', 'action.simpan': 'Save', 'action.batal': 'Cancel', 'action.ekspor': 'Export', 'action.impor': 'Import',
    'empty.aset': 'No assets yet. Add the first one.', 'empty.tidakCocok': 'No assets match your search or filters.', 'empty.arsip': 'No archive yet.', 'empty.sampah': 'No items in trash.',
    'title.aset': 'Assets & locations', 'sub.aset': 'One name, many storage locations. Click a name for details.',
    'title.lokasi': 'Storage', 'sub.lokasi': 'Manage storage locations here once, then pick from the dropdown when adding an asset.',
    'title.backup': 'Backup 3-2-1', 'sub.backup': 'Assets that do not yet have 3 copies across 2 media + 1 offsite.',
    'title.arsip': 'Archive', 'sub.arsip': 'Assets that are no longer active.',
    'title.sampah': 'Trash', 'sub.sampah': 'Deleted assets and locations. Automatically purged after 30 days.',
    'title.pengaturan': 'Settings', 'sub.pengaturan': 'Manage your data and preferences',
    'loc.pen': 'Storage', 'loc.tipe': 'Type', 'loc.path': 'General path', 'loc.pakai': 'Used by',
    'tr.nama': 'Name', 'tr.dihapus': 'Deleted on',
    'p.arsip': 'Archived assets', 'p.trash': 'Deleted items',
    'opt.copy0': '0 copies', 'opt.copy1': '1 copy', 'opt.copy2': '2 copies', 'opt.copy3': '3+ copies',
    'bulk.dipilih': 'N selected', 'bulk.arsip': 'Archive', 'action.permanent': 'Delete permanently',
    'aset.salinanUnit': 'copies', 'aset.tambahTag': 'Add tag', 'aset.hapusTag': 'Remove tag', 'palette.open': 'Quick search', 'attention.title': 'Needs attention', 'attention.all': 'See all', 'kpi.seeIncomplete': 'Fix {n} assets', 'palette.title': 'Quick search', 'palette.placeholder': 'Search assets, storage, or pages…', 'palette.none': 'No results.', 'palette.hint': '↑↓ select · Enter open · Esc close', 'palette.page': 'Page', 'palette.asset': 'Asset', 'palette.storage': 'Storage', 'tags.manage': 'Manage tags', 'tags.title': 'Manage tags', 'tags.hint': 'Rename, merge into an existing tag, or remove a tag from every asset.', 'tags.empty': 'No tags yet.', 'tags.count': '{n} assets', 'tags.rename': 'Rename', 'tags.delete': 'Delete', 'tags.save': 'Save', 'tags.cancel': 'Cancel', 'tags.deleteConfirm': 'Remove tag "{tag}" from {n} assets?', 'tags.renamed': 'Tag updated', 'tags.deleted': 'Tag removed', 'bulk.verify': 'Mark verified', 'bulk.done': '{n} items updated', 'undo.action': 'Undo', 'undo.done': 'Change undone', 'verify.overviewTitle': 'Copies to verify', 'verify.none': 'All copies have been verified recently.', 'settings.exportCsvTitle': 'Export CSV', 'settings.exportCsvHelp': 'One row per copy, for spreadsheets.', 'settings.exportCsvBtn': 'Export CSV', 'settings.exportCsvToast': 'CSV exported', 'settings.storageUsageTitle': 'Local storage', 'settings.storageUsage': '{used} used of {quota}', 'settings.storageUnavailable': 'Not available in this browser', 'csv.asset': 'Asset', 'csv.tags': 'Tags', 'csv.notes': 'Notes', 'csv.storage': 'Storage', 'csv.type': 'Type', 'csv.role': 'Role', 'csv.path': 'Path', 'csv.verified': 'Last verified', 'csv.verifyStatus': 'Verify status', 'csv.none': 'No copies', 'csv.archived': 'Archived', 'settings.saveFailed': 'Could not save data. Export a backup now.', 'settings.snapshotTitle': 'Pre-import snapshot', 'settings.snapshotHelp': 'Restore the data from before the last import or demo load.', 'settings.restoreSnapshot': 'Restore', 'settings.restoreSnapshotConfirm': 'Restore the snapshot? Current data will be replaced.', 'settings.snapshotRestored': 'Snapshot restored', 'settings.importSnapshotNote': 'A snapshot of your current data will be saved first and can be restored from Settings.', 'settings.exportReminderNever': 'You have never exported your catalog. Export a JSON backup so it survives this browser.', 'settings.exportReminderOld': 'Last export was {days} days ago. Export a fresh backup.', 'integrity.copyNoPath': 'Copy without a path', 'badge.sameDomain': 'Same failure domain', 'sum.domainOk': 'domains differ', 'verify.markOk': 'Mark verified', 'verify.markFailed': 'Mark failed', 'verify.never': 'Not verified yet', 'verify.failed': 'Verification failed', 'verify.overdue': 'Last verified over 90 days ago', 'verify.on': 'Verified {date}', 'verify.attention': '{n} copies need (re-)verification', 'm2.storageDomain': 'Failure domain (optional)', 'm2.storageDomainHint': 'Provider + account or physical location shared by storages. Copies in the same domain are not independent backups. Leave blank if not applicable.', 'aset.nosal': 'No copies yet.',
    'pick.assets': 'Select all assets', 'pick.loc': 'Select all locations', 'pick.archive': 'Select all archived', 'pick.trash': 'Select all items',
    'empty.loc': 'No storage locations yet. Add the first one.', 'empty.backup': 'All assets are 3-2-1 compliant.',
    'btn.tutup': 'Close', 'btn.batal': 'Cancel', 'btn.simpan': 'Save', 'btn.ubahaset': 'Edit asset', 'btn.detailaset': 'Asset details',
    'btn.arsihall': 'Export all data', 'btn.imporall': 'Import data', 'btn.mudata': 'Load sample data', 'btn.hapusall': 'Delete all data', 'btn.hapus': 'Delete',
    'btn.smTitle': 'Add storage location',
  'card.link': 'View & add locations',
    'act.addAsset': '+ Add asset', 'act.addStorage': '+ Add storage location', 'act.addCopy': '+ Add', 'act.edit': 'Edit', 'act.detail': 'Detail', 'sum.0': 'no copies', 'sum.1': '1 copy', 'sum.2': '2 copies', 'sum.total': 'assets still incomplete', 'sum.media': 'media differ', 'sum.offsiteYes': 'Offsite available', 'sum.offsiteNo': 'No offsite', 'meta.aktif': 'N active', 'meta.item': 'N items', 'meta.terarsip': 'N archived', 'meta.loc': 'N locations', 'meta.dipakai': 'N used', 'meta.aset': 'N assets', 'loc.unused': 'Not used', 'loc.archived': '(archived)', 'loc.moreSuffix': 'more', 'type.other': 'Other', 'btn.smTitleEdit': 'Edit storage location', 'filter.typeAll': 'All types', 'h2.active': 'Active assets', 'h2.backupWarn': 'Heads up', 'btn.exportJson': 'Download JSON copies (assets + storage locations).', 'btn.importReplace': 'Replace data with a JSON file.', 'btn.loadDemo': 'Fill 50 dummy assets for live testing.', 'btn.dangerWarn': 'This action cannot be undone.', 'kpi.totalLoc': 'Total locations', 'btn.addCopyLabel': 'Add copy', 'btn.addAsset': 'Add asset', 'meta.backupHint': 'Click an asset to view & add location.', 'prefs.label': 'Preferences', 'dark.help': 'Enable dark mode for the entire app.', 'about.title': 'About', 'about.data': 'Data is stored locally on this device. No server.', 'm2.tags': 'Tags (comma-separated)', 'm2.notes': 'Notes', 'm2.storageName': 'Storage name', 'm2.storageType': 'Storage type', 'm2.storagePath': 'General path of storage', 'm2.storagePathHint': 'General path or storage link. Specific folder/file path per asset is set when adding a copy.', 'm2.locHint': 'Pick a storage, then fill the specific folder/file path of this asset.', 'm2.goStorage': 'Manage on the Storage locations page', 'about.text': 'Vault records where your files and folders are stored. Storage locations are managed in one place on the Storage locations page, then assets just need to pick locations from the dropdown. Each copy has a primary, secondary, or offsite role for the 3-2-1 strategy.',

  },
  id: {
    'nav.aset': 'Aset', 'nav.lokasi': 'Storage', 'nav.backup': 'Backup 3-2-1', 'nav.arsip': 'Arsip', 'nav.pengaturan': 'Pengaturan', 'nav.sampah': 'Tempat sampah',
    'group.lokasi': 'Lokasi', 'group.pengaturan': 'Pengaturan', 'group.sampah': 'Sampah',
    'sub.settingsNew': 'Kelola data dan preferensi', 'settings.cardData': 'Data dan backup', 'settings.cardPrefs': 'Preferensi', 'settings.cardDev': 'Pengembang', 'settings.cardDanger': 'Zona bahaya', 'settings.exportTitle': 'Ekspor semua data', 'settings.exportHelpPrefix': 'Ekspor terakhir: ', 'settings.importTitle': 'Impor data', 'settings.importHelp': 'Ganti atau gabung dari file JSON', 'settings.viewFormat': 'Lihat format', 'settings.exportBtn': 'Ekspor', 'settings.importBtn': 'Impor', 'settings.langTitle': 'Bahasa', 'settings.darkTitle': 'Tampilan gelap', 'settings.loadTitle': 'Muat data contoh', 'settings.loadHelp': 'Isi 50 aset dummy untuk uji tampilan live.', 'settings.loadBtn': 'Muat', 'settings.deleteTitle': 'Hapus semua data', 'settings.deleteHelp': 'Tindakan ini tidak dapat dibatalkan. Ketik DELETE untuk mengonfirmasi.', 'settings.deleteBtn': 'Hapus', 'settings.footer': 'Data disimpan lokal di perangkat ini. Tidak ada server.', 'settings.jsonFormatTitle': 'Format JSON', 'settings.copy': 'Salin', 'settings.downloadTemplate': 'Unduh templat', 'settings.importPreviewPrefix': 'File berisi ', 'settings.importReplace': 'Ganti', 'settings.importMerge': 'Gabung', 'settings.importConfirmTitle': 'Import data', 'settings.importConfirm': 'Konfirmasi impor', 'settings.deleteConfirmTitle': 'Hapus semua data', 'settings.deleteConfirmText': 'Ketik DELETE untuk mengonfirmasi.', 'settings.deleteConfirmDo': 'Konfirmasi hapus', 'settings.exportToast': 'Ekspor berhasil', 'settings.importToast': 'Impor berhasil', 'settings.deleteToast': 'Semua data dihapus', 'title.settings': 'Pengaturan', 'settings.exportHelp': 'Ekspor terakhir: {date} · {count} item',
    'settings.importInvalid': 'File JSON tidak valid (versi harus 4).',
    'settings.importPreview': 'File berisi {n} aset, {m} lokasi penyimpanan', 'settings.neverExport': 'Belum pernah', 'pager.of': 'dari', 'pager.prev': 'Sebelumnya', 'pager.next': 'Berikutnya', 'pager.prevAria': 'Halaman sebelumnya', 'pager.nextAria': 'Halaman berikutnya', 'm2.copyPathTitle': 'Klik untuk mengubah path', 'empty.backupNone': 'Tidak ada aset yang cocok dengan filter ini.', 'loc.searchPh': 'Cari nama atau path…', 'loc.listTitle': 'Daftar lokasi penyimpanan', 'integrity.title': 'Pemeriksaan integritas data', 'integrity.dupTitle': 'Judul duplikat', 'integrity.samePath': 'Storage & path sama', 'integrity.dupStorage': 'Penyimpanan berbagi path ini', 'integrity.tabAll': 'Semua', 'integrity.showMore': 'Muat lebih banyak', 'view.details': 'Detail', 'view.list': 'Daftar', 'view.cards': 'Kartu', 'asset.status': 'Status', 'asset.sort': 'Urutkan', 'card.menu': 'Aksi lainnya', 'a11y.skip': 'Lewati ke konten', 'badge.healthy': 'Sehat', 'badge.noCopies': 'Tanpa salinan', 'badge.singleCopy': 'Satu salinan', 'badge.missingOffsite': 'Belum ada offsite', 'badge.singleMedia': 'Satu media', 'badge.missingCopies': 'Kurang salinan', 'card.added': 'Dibuat', 'card.edited': 'Diubah', 'loc.chipAll': 'Semua', 'loc.unusedChip': 'Tidak dipakai', 'loc.viewAssets': 'Lihat aset', 'loc.assetsUnit': 'aset', 'settings.loadConfirm': 'Muat 50 data contoh? Data saat ini akan diganti.', 'trash.emptyConfirm': 'Hapus semua item di tempat sampah? Tindakan ini tidak dapat dibatalkan.',
    'brand.workspace': 'Ruang kerja', 'brand.pribadi': 'Pribadi', 'lang.label': 'Bahasa',
    'aset.nama': 'Nama aset', 'aset.salinan': 'Salinan', 'aset.penyimpanan': 'Penyimpanan', 'aset.tag': 'Tag', 'aset.aksi': 'Aksi', 'aset.pilih': 'Pilih',
    'kpi.total': 'Total aset', 'kpi.patuh': 'Patuh 3-2-1', 'kpi.belum': 'Belum lengkap', 'kpi.salinan': 'Salinan total',
    'filter.cari': 'Cari nama, tag, lokasi…', 'filter.tag': 'Semua tag', 'filter.penyimpanan': 'Semua penyimpanan', 'filter.salinan': 'Semua salinan',
    'action.detail': 'Detail', 'action.arsip': 'Arsip', 'action.hapus': 'Hapus', 'action.pulihkan': 'Pulihkan', 'action.ubah': 'Ubah', 'action.tutup': 'Tutup', 'action.simpan': 'Simpan', 'action.batal': 'Batal', 'action.ekspor': 'Ekspor', 'action.impor': 'Impor',
    'empty.aset': 'Belum ada aset. Tambahkan yang pertama.', 'empty.tidakCocok': 'Tidak ada aset yang cocok dengan pencarian atau filter.', 'empty.arsip': 'Belum ada arsip.', 'empty.sampah': 'Belum ada item di tempat sampah.',
    'title.aset': 'Aset & lokasi', 'sub.aset': 'Satu nama, banyak lokasi penyimpanan. Klik nama untuk melihat detail.',
    'title.lokasi': 'Storage', 'sub.lokasi': 'Kelola tempat penyimpanan sekali di sini, lalu pilih dari dropdown saat menambah aset.',
    'title.backup': 'Backup 3-2-1', 'sub.backup': 'Aset yang belum memiliki 3 salinan di 2 media + 1 offsite.',
    'title.arsip': 'Arsip', 'sub.arsip': 'Aset yang tidak lagi aktif.',
    'title.sampah': 'Tempat sampah', 'sub.sampah': 'Aset dan lokasi yang dihapus. Otomatis terhapus setelah 30 hari.',
    'title.pengaturan': 'Pengaturan', 'sub.pengaturan': 'Kelola data dan preferensi',
    'loc.pen': 'Penyimpanan', 'loc.tipe': 'Tipe', 'loc.path': 'Path umum', 'loc.pakai': 'Dipakai oleh',
    'tr.nama': 'Nama', 'tr.dihapus': 'Dihapus pada',
    'p.arsip': 'Aset terarsip', 'p.trash': 'Item terhapus',
    'opt.copy0': '0 salinan', 'opt.copy1': '1 salinan', 'opt.copy2': '2 salinan', 'opt.copy3': '3 salinan dan lebih',
    'bulk.dipilih': 'N dipilih', 'bulk.arsip': 'Arsipkan', 'action.permanent': 'Hapus permanen',
    'aset.salinanUnit': 'salinan', 'aset.tambahTag': 'Tambah tag', 'aset.hapusTag': 'Hapus tag', 'palette.open': 'Cari cepat', 'attention.title': 'Perlu perhatian', 'attention.all': 'Lihat semua', 'kpi.seeIncomplete': 'Perbaiki {n} aset', 'palette.title': 'Pencarian cepat', 'palette.placeholder': 'Cari aset, storage, atau halaman…', 'palette.none': 'Tidak ada hasil.', 'palette.hint': '↑↓ pilih · Enter buka · Esc tutup', 'palette.page': 'Halaman', 'palette.asset': 'Aset', 'palette.storage': 'Storage', 'tags.manage': 'Kelola tag', 'tags.title': 'Kelola tag', 'tags.hint': 'Ubah nama, gabungkan ke tag yang sudah ada, atau hapus tag dari semua aset.', 'tags.empty': 'Belum ada tag.', 'tags.count': '{n} aset', 'tags.rename': 'Ubah', 'tags.delete': 'Hapus', 'tags.save': 'Simpan', 'tags.cancel': 'Batal', 'tags.deleteConfirm': 'Hapus tag "{tag}" dari {n} aset?', 'tags.renamed': 'Tag diperbarui', 'tags.deleted': 'Tag dihapus', 'bulk.verify': 'Tandai terverifikasi', 'bulk.done': '{n} item diperbarui', 'undo.action': 'Urungkan', 'undo.done': 'Perubahan dibatalkan', 'verify.overviewTitle': 'Salinan perlu diverifikasi', 'verify.none': 'Semua salinan sudah diverifikasi baru-baru ini.', 'settings.exportCsvTitle': 'Ekspor CSV', 'settings.exportCsvHelp': 'Satu baris per salinan, untuk spreadsheet.', 'settings.exportCsvBtn': 'Ekspor CSV', 'settings.exportCsvToast': 'CSV diekspor', 'settings.storageUsageTitle': 'Penyimpanan lokal', 'settings.storageUsage': '{used} terpakai dari {quota}', 'settings.storageUnavailable': 'Tidak tersedia di browser ini', 'csv.asset': 'Aset', 'csv.tags': 'Tag', 'csv.notes': 'Catatan', 'csv.storage': 'Penyimpanan', 'csv.type': 'Tipe', 'csv.role': 'Peran', 'csv.path': 'Path', 'csv.verified': 'Terakhir diverifikasi', 'csv.verifyStatus': 'Status verifikasi', 'csv.none': 'Tanpa salinan', 'csv.archived': 'Diarsipkan', 'settings.saveFailed': 'Gagal menyimpan data. Segera export backup.', 'settings.snapshotTitle': 'Snapshot sebelum impor', 'settings.snapshotHelp': 'Pulihkan data sebelum impor atau muat contoh terakhir.', 'settings.restoreSnapshot': 'Pulihkan', 'settings.restoreSnapshotConfirm': 'Pulihkan snapshot? Data saat ini akan diganti.', 'settings.snapshotRestored': 'Snapshot dipulihkan', 'settings.importSnapshotNote': 'Snapshot data saat ini akan disimpan lebih dulu dan bisa dipulihkan dari Pengaturan.', 'settings.exportReminderNever': 'Katalogmu belum pernah di-export. Export backup JSON agar tidak hilang bersama browser ini.', 'settings.exportReminderOld': 'Export terakhir {days} hari lalu. Export backup terbaru.', 'integrity.copyNoPath': 'Salinan tanpa path', 'badge.sameDomain': 'Domain kegagalan sama', 'sum.domainOk': 'domain berbeda', 'verify.markOk': 'Tandai terverifikasi', 'verify.markFailed': 'Tandai gagal', 'verify.never': 'Belum diverifikasi', 'verify.failed': 'Verifikasi gagal', 'verify.overdue': 'Terakhir diverifikasi >90 hari lalu', 'verify.on': 'Terverifikasi {date}', 'verify.attention': '{n} salinan perlu (re)verifikasi', 'm2.storageDomain': 'Domain kegagalan (opsional)', 'm2.storageDomainHint': 'Provider + akun atau lokasi fisik yang dipakai bersama beberapa storage. Salinan dalam satu domain yang sama bukan backup yang independen. Kosongkan jika tidak berlaku.', 'aset.nosal': 'Belum ada salinan.',
    'pick.assets': 'Pilih semua aset', 'pick.loc': 'Pilih semua lokasi', 'pick.archive': 'Pilih semua arsip', 'pick.trash': 'Pilih semua item',
    'empty.loc': 'Belum ada lokasi penyimpanan. Tambahkan yang pertama.', 'empty.backup': 'Semua aset sudah patuh 3-2-1.',
    'btn.tutup': 'Tutup', 'btn.batal': 'Batal', 'btn.simpan': 'Simpan', 'btn.ubahaset': 'Ubah aset', 'btn.detailaset': 'Detail aset',
    'btn.arsihall': 'Ekspor semua data', 'btn.imporall': 'Impor data', 'btn.mudata': 'Muat data contoh', 'btn.hapusall': 'Hapus semua data', 'btn.hapus': 'Hapus',
    'btn.smTitle': 'Tambah lokasi penyimpanan',
  'card.link': '查看并添加位置',
  'card.link': 'Lihat & tambah lokasi',
    'act.addAsset': '+ Tambah aset', 'act.addStorage': '+ Tambah lokasi', 'act.addCopy': '+ Tambah', 'act.edit': 'Ubah', 'act.detail': 'Detail', 'sum.0': 'tanpa salinan', 'sum.1': '1 salinan', 'sum.2': '2 salinan', 'sum.total': 'aset belum lengkap', 'sum.media': 'media berbeda', 'sum.offsiteYes': 'Offsite ada', 'sum.offsiteNo': 'Tanpa offsite', 'meta.aktif': 'N aktif', 'meta.item': 'N item', 'meta.terarsip': 'N terarsip', 'meta.loc': 'N lokasi', 'meta.dipakai': 'N dipakai', 'meta.aset': 'N aset', 'loc.unused': 'Belum dipakai', 'loc.archived': '(arsip)', 'loc.moreSuffix': 'lainnya', 'type.other': 'Lainnya', 'btn.smTitleEdit': 'Ubah lokasi penyimpanan', 'filter.typeAll': 'Semua tipe', 'h2.active': 'Aset aktif', 'h2.backupWarn': 'Perlu perhatian', 'btn.exportJson': 'Unduh salinan JSON (aset + lokasi penyimpanan).', 'btn.importReplace': 'Ganti data dengan file JSON.', 'btn.loadDemo': 'Isi 50 aset dummy untuk uji tampilan live.', 'btn.dangerWarn': 'Tindakan ini tidak dapat dibatalkan.', 'kpi.totalLoc': 'Total lokasi', 'btn.addCopyLabel': 'Tambah salinan', 'btn.addAsset': 'Tambah aset', 'meta.backupHint': 'Klik aset untuk melihat & menambah lokasi', 'prefs.label': 'Preferensi', 'dark.help': 'Aktifkan tampilan gelap untuk seluruh aplikasi.', 'about.title': 'Tentang', 'about.data': 'Data disimpan lokal di perangkat ini. Tidak ada server.', 'm2.tags': 'Tag (pisahkan dengan koma)', 'm2.notes': 'Catatan', 'm2.storageName': 'Nama penyimpanan', 'm2.storageType': 'Tipe penyimpanan', 'm2.storagePath': 'Path umum penyimpanan', 'm2.storagePathHint': 'Path umum atau link penyimpanan. Path spesifik folder atau file tiap aset diisi saat menambah salinan.', 'm2.locHint': 'Pilih penyimpanan, lalu isi path spesifik folder atau file aset ini.', 'm2.goStorage': 'Kelola di halaman Lokasi penyimpanan', 'about.text': 'Vault mencatat di mana file dan folder Anda disimpan. Lokasi penyimpanan dikelola sekali di halaman Lokasi penyimpanan, lalu aset cukup memilih lokasi dari dropdown. Setiap salinan punya peran primary, secondary, atau offsite untuk strategi backup 3-2-1.',

  },
  zh: {
    'nav.aset': '资产', 'nav.lokasi': '存储', 'nav.backup': '备份 3-2-1', 'nav.arsip': '归档', 'nav.pengaturan': '设置', 'nav.sampah': '回收站',
    'group.lokasi': '位置', 'group.pengaturan': '设置', 'group.sampah': '回收站',
    'sub.settingsNew': '管理数据和偏好', 'settings.cardData': '数据与备份', 'settings.cardPrefs': '偏好设置', 'settings.cardDev': '开发者', 'settings.cardDanger': '危险区域', 'settings.exportTitle': '导出所有数据', 'settings.exportHelpPrefix': '上次导出：', 'settings.importTitle': '导入数据', 'settings.importHelp': '从 JSON 文件替换或合并', 'settings.viewFormat': '查看格式', 'settings.exportBtn': '导出', 'settings.importBtn': '导入', 'settings.langTitle': '语言', 'settings.darkTitle': '深色模式', 'settings.loadTitle': '加载示例数据', 'settings.loadHelp': '填充 50 个示例资产以测试显示', 'settings.loadBtn': '加载', 'settings.deleteTitle': '删除所有数据', 'settings.deleteHelp': '此操作不可逆。输入 DELETE 以确认。', 'settings.deleteBtn': '删除', 'settings.footer': '数据存储在此设备的本地。无服务器。', 'settings.jsonFormatTitle': 'JSON 格式', 'settings.copy': '复制', 'settings.downloadTemplate': '下载模板', 'settings.importPreviewPrefix': '文件包含 ', 'settings.importReplace': '替换', 'settings.importMerge': '合并', 'settings.importConfirmTitle': '导入数据', 'settings.importConfirm': '确认导入', 'settings.deleteConfirmTitle': '删除所有数据', 'settings.deleteConfirmText': '输入 DELETE 以确认。', 'settings.deleteConfirmDo': '确认删除', 'settings.exportToast': '导出成功', 'settings.importToast': '导入成功', 'settings.deleteToast': '所有数据已删除', 'title.settings': '设置', 'settings.exportHelp': '上次导出：{date} · {count} 个资产',
    'settings.importInvalid': 'JSON 文件无效（版本必须为 4）。', 'settings.importPreview': '文件包含 {n} 个资产、{m} 个存储位置', 'settings.neverExport': '从未', 'pager.of': '共', 'pager.prev': '上一页', 'pager.next': '下一页', 'pager.prevAria': '上一页', 'pager.nextAria': '下一页', 'm2.copyPathTitle': '点击编辑路径', 'empty.backupNone': '没有符合此筛选条件的资产。', 'loc.searchPh': '搜索名称或路径…', 'loc.listTitle': '存储位置列表', 'integrity.title': '数据完整性检查', 'integrity.dupTitle': '重复标题', 'integrity.samePath': '相同存储与路径', 'integrity.dupStorage': '存储共用此路径', 'integrity.tabAll': '全部', 'integrity.showMore': '显示更多', 'view.details': '详情', 'view.list': '列表', 'view.cards': '卡片', 'asset.status': '状态', 'asset.sort': '排序', 'card.menu': '更多操作', 'a11y.skip': '跳到内容', 'badge.healthy': '健康', 'badge.noCopies': '无副本', 'badge.singleCopy': '单副本', 'badge.missingOffsite': '缺少异地副本', 'badge.singleMedia': '单一介质', 'badge.missingCopies': '缺少副本', 'card.added': '创建于', 'card.edited': '编辑于', 'loc.chipAll': '全部', 'loc.unusedChip': '未使用', 'loc.viewAssets': '查看资产', 'loc.assetsUnit': '个资产', 'settings.loadConfirm': '加载 50 个示例资产？当前数据将被替换。', 'trash.emptyConfirm': '删除回收站中的所有项目？此操作无法撤销。', 'card.link': '查看并添加位置', 'act.addAsset': '+ 添加资产', 'act.addStorage': '+ 添加存储位置', 'act.addCopy': '+ 添加', 'act.edit': '编辑', 'act.detail': '详情', 'sum.0': '无副本', 'sum.1': '1 个副本', 'sum.2': '2 个副本', 'sum.total': '个资产仍不完整', 'sum.media': '介质不同', 'sum.offsiteYes': '有异地副本', 'sum.offsiteNo': '无异地副本', 'meta.aktif': 'N 个使用中', 'meta.item': 'N 个项目', 'meta.terarsip': 'N 个已归档', 'meta.loc': 'N 个位置', 'meta.dipakai': 'N 个被使用', 'meta.aset': 'N 个资产', 'loc.unused': '未使用', 'loc.archived': '(已归档)', 'loc.moreSuffix': '更多', 'type.other': '其他', 'btn.smTitleEdit': '编辑存储位置', 'filter.typeAll': '所有类型', 'h2.active': '使用中的资产', 'h2.backupWarn': '提醒', 'btn.exportJson': '下载 JSON 副本（资产 + 存储位置）。', 'btn.importReplace': '用 JSON 文件替换数据。', 'btn.loadDemo': '填充 50 个示例资产以测试显示。', 'btn.dangerWarn': '此操作无法撤销。', 'kpi.totalLoc': '位置总数', 'btn.addCopyLabel': '添加副本', 'btn.addAsset': '添加资产', 'meta.backupHint': '点击资产以查看并添加位置。', 'prefs.label': '偏好设置', 'dark.help': '为整个应用启用深色模式。', 'about.title': '关于', 'about.data': '数据存储在此设备的本地。无服务器。', 'm2.tags': '标签（以逗号分隔）', 'm2.notes': '备注', 'm2.storageName': '存储名称', 'm2.storageType': '存储类型', 'm2.storagePath': '存储通用路径', 'm2.storagePathHint': '通用路径或存储链接。每个资产的特定文件夹/文件路径在添加副本时设置。', 'm2.locHint': '选择存储，然后填写此资产的特定文件夹/文件路径。', 'm2.goStorage': '在存储位置页面管理', 'about.text': 'Vault 记录您的文件和文件夹所存储的位置。存储位置在存储位置页面统一管理，资产只需从下拉菜单中选择位置。每个副本都有主副本、次副本或异地副本角色，用于 3-2-1 策略。',
    'brand.workspace': '工作区', 'brand.pribadi': '个人', 'lang.label': '语言',
    'aset.nama': '资产名称', 'aset.salinan': '副本', 'aset.penyimpanan': '存储', 'aset.tag': '标签', 'aset.aksi': '操作', 'aset.pilih': '选择',
    'kpi.total': '资产总数', 'kpi.patuh': '符合 3-2-1', 'kpi.belum': '未完成', 'kpi.salinan': '副本总数',
    'filter.cari': '搜索名称、标签、位置…', 'filter.tag': '所有标签', 'filter.penyimpanan': '所有存储', 'filter.salinan': '所有副本',
    'action.detail': '详情', 'action.arsip': '归档', 'action.hapus': '删除', 'action.pulihkan': '恢复', 'action.ubah': '编辑', 'action.tutup': '关闭', 'action.simpan': '保存', 'action.batal': '取消', 'action.ekspor': '导出', 'action.impor': '导入',
    'empty.aset': '暂无资产。请添加第一个。', 'empty.tidakCocok': '没有匹配的资产。', 'empty.arsip': '暂无归档。', 'empty.sampah': '回收站为空。',
    'title.aset': '资产与位置', 'sub.aset': '一个名称，多个存储位置。点击名称查看详情。',
    'title.lokasi': '存储', 'sub.lokasi': '在这里一次性管理存储位置，添加资产时从下拉列表中选择。',
    'title.backup': '备份 3-2-1', 'sub.backup': '尚未拥有 3 份副本（2 种介质 + 1 份异地）的资产。',
    'title.arsip': '归档', 'sub.arsip': '不再使用的资产。',
    'title.sampah': '回收站', 'sub.sampah': '已删除的资产和位置。30 天后自动清空。',
    'title.pengaturan': '设置', 'sub.pengaturan': '管理数据和偏好',
    'loc.pen': '存储', 'loc.tipe': '类型', 'loc.path': '通用路径', 'loc.pakai': '被使用',
    'tr.nama': '名称', 'tr.dihapus': '删除于',
    'p.arsip': '已归档资产', 'p.trash': '已删除项目',
    'opt.copy0': '0 副本', 'opt.copy1': '1 副本', 'opt.copy2': '2 副本', 'opt.copy3': '3 副本及以上',
    'bulk.dipilih': '已选择 N 项', 'bulk.arsip': '归档', 'action.permanent': '永久删除',
    'aset.salinanUnit': '副本', 'aset.tambahTag': '添加标签', 'aset.hapusTag': '删除标签', 'palette.open': '快速搜索', 'attention.title': '需要注意', 'attention.all': '查看全部', 'kpi.seeIncomplete': '修复 {n} 个资产', 'palette.title': '快速搜索', 'palette.placeholder': '搜索资产、存储或页面…', 'palette.none': '无结果。', 'palette.hint': '↑↓ 选择 · Enter 打开 · Esc 关闭', 'palette.page': '页面', 'palette.asset': '资产', 'palette.storage': '存储', 'tags.manage': '管理标签', 'tags.title': '管理标签', 'tags.hint': '重命名、合并到现有标签，或从所有资产中删除标签。', 'tags.empty': '暂无标签。', 'tags.count': '{n} 个资产', 'tags.rename': '重命名', 'tags.delete': '删除', 'tags.save': '保存', 'tags.cancel': '取消', 'tags.deleteConfirm': '从 {n} 个资产中删除标签“{tag}”？', 'tags.renamed': '标签已更新', 'tags.deleted': '标签已删除', 'bulk.verify': '标记为已验证', 'bulk.done': '{n} 项已更新', 'undo.action': '撤销', 'undo.done': '更改已撤销', 'verify.overviewTitle': '需要验证的副本', 'verify.none': '所有副本最近均已验证。', 'settings.exportCsvTitle': '导出 CSV', 'settings.exportCsvHelp': '每份副本一行，便于表格处理。', 'settings.exportCsvBtn': '导出 CSV', 'settings.exportCsvToast': 'CSV 已导出', 'settings.storageUsageTitle': '本地存储', 'settings.storageUsage': '已用 {used}，共 {quota}', 'settings.storageUnavailable': '此浏览器不可用', 'csv.asset': '资产', 'csv.tags': '标签', 'csv.notes': '备注', 'csv.storage': '存储', 'csv.type': '类型', 'csv.role': '角色', 'csv.path': '路径', 'csv.verified': '上次验证', 'csv.verifyStatus': '验证状态', 'csv.none': '无副本', 'csv.archived': '已归档', 'settings.saveFailed': '无法保存数据。请立即导出备份。', 'settings.snapshotTitle': '导入前快照', 'settings.snapshotHelp': '恢复上次导入或加载示例数据之前的数据。', 'settings.restoreSnapshot': '恢复', 'settings.restoreSnapshotConfirm': '恢复快照？当前数据将被替换。', 'settings.snapshotRestored': '快照已恢复', 'settings.importSnapshotNote': '将先保存当前数据的快照，可在设置中恢复。', 'settings.exportReminderNever': '您从未导出过目录。导出 JSON 备份，以免随浏览器一起丢失。', 'settings.exportReminderOld': '上次导出已是 {days} 天前。导出最新备份。', 'integrity.copyNoPath': '副本缺少路径', 'badge.sameDomain': '同一故障域', 'sum.domainOk': '故障域不同', 'verify.markOk': '标记为已验证', 'verify.markFailed': '标记为失败', 'verify.never': '尚未验证', 'verify.failed': '验证失败', 'verify.overdue': '已超过 90 天未验证', 'verify.on': '已验证 {date}', 'verify.attention': '{n} 份副本需要（重新）验证', 'm2.storageDomain': '故障域（可选）', 'm2.storageDomainHint': '多个存储共用的提供商+账户或物理位置。同一故障域内的副本不算独立备份。不适用时留空。', 'aset.nosal': '暂无副本。',
    'pick.assets': '选择所有资产', 'pick.loc': '选择所有位置', 'pick.archive': '选择所有已归档资产', 'pick.trash': '选择所有已删除项目',
    'empty.loc': '暂无存储位置。请添加第一个。', 'empty.backup': '所有资产均已满足 3-2-1。',
    'btn.tutup': '关闭', 'btn.batal': '取消', 'btn.simpan': '保存', 'btn.ubahaset': '编辑资产', 'btn.detailaset': '资产详情',
    'btn.arsihall': '导出所有数据', 'btn.imporall': '导入数据', 'btn.mudata': '加载示例数据', 'btn.hapusall': '删除所有数据', 'btn.hapus': '删除',
    'btn.smTitle': '添加存储位置',
  },
};
let lang = 'id';
try { const saved = localStorage.getItem('vault.lang'); if (I18N[saved]) lang = saved; } catch (e) {}
function t(key) { const d = I18N[lang] || I18N.en; return d[key] || I18N.en[key] || key; }
function tn(key, n) { return t(key).replace('N', String(n)); }
TYPE_LABEL.other = t('type.other');
function applyLang() {
  document.documentElement.setAttribute('lang', lang === 'id' ? 'id' : lang === 'zh' ? 'zh-CN' : 'en');
  $$('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
    if (el.tagName === 'INPUT') el.setAttribute('aria-label', t(el.dataset.i18n));
  });
  $$('[data-i18n-ph]').forEach(el => { el.setAttribute('placeholder', t(el.dataset.i18nPh)); });
  const sel = $('#langSelect');
  if (sel) sel.value = lang;
  if (typeof updateLastExportInfo === 'function') updateLastExportInfo();
  if (typeof updateStorageUsage === 'function') updateStorageUsage();
  if (typeof setTopbarPage === 'function' && typeof currentView !== 'undefined') setTopbarPage(currentView);
}
function setLang(next) {
  if (!I18N[next]) return;
  lang = next;
  try { localStorage.setItem('vault.lang', next); } catch (e) {}
  applyLang();
  if (typeof refreshCurrent === 'function') refreshCurrent();
  if (typeof renderLocations === 'function' && currentView === 'storage') renderLocations();
}

/* ---------- state ---------- */
let data = load();
purgeTrash();
let editingId = null;
let editingStorageId = null;
let detailId = null;
let tagEditing = false;
let currentView = 'bookmarks';

function load() {
  try {
    const raw4 = localStorage.getItem(STORAGE_KEY);
    if (raw4) return normalizeState(JSON.parse(raw4));
    const raw3 = localStorage.getItem(LEGACY_V3_KEY);
    if (raw3) {
      const migrated = migrateV3(JSON.parse(raw3));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
    const raw2 = localStorage.getItem(LEGACY_V2_KEY);
    if (raw2) {
      const migrated = migrateV2(JSON.parse(raw2));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch (e) {}
  const seed = seedData();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}
let saveFailedShown = false;
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    saveFailedShown = false;
  } catch (e) {
    if (!saveFailedShown) {
      saveFailedShown = true;
      showToast(t('settings.saveFailed'), 'error');
    }
  }
}
function purgeTrash() {
  if (!Array.isArray(data.trash)) return;
  const before = data.trash.length;
  data.trash = data.trash.filter(e => Date.now() - new Date(e.trashedAt || 0).getTime() < TRASH_TTL);
  if (data.trash.length !== before) save();
}

function seedData() {
  const t = now();
  const storage = [
    { id: 's_gdrive', name: 'Google Drive', type: 'cloud', path: 'https://drive.google.com', domain: 'Google Drive · akun pribadi', note: 'Folder foto keluarga.', createdAt: t, updatedAt: t },
    { id: 's_t7', name: 'Samsung T7 1TB', type: 'ssd', path: 'D:\\Backup', note: 'SSD eksternal di meja kerja.', createdAt: t, updatedAt: t },
    { id: 's_onedrive', name: 'OneDrive', type: 'cloud', path: 'https://onedrive.live.com', domain: 'Microsoft · akun pribadi', note: 'Sinkron otomatis dari laptop.', createdAt: t, updatedAt: t },
    { id: 's_wd_docs', name: 'WD Blue 1TB', type: 'hdd', path: 'E:\\', note: 'HDD internal.', createdAt: t, updatedAt: t },
    { id: 's_gdrive_kerja', name: 'Google Drive Kerja', type: 'cloud', path: 'https://drive.google.com', domain: 'Google Drive · akun kantor', note: 'Akun kantor.', createdAt: t, updatedAt: t },
    { id: 's_crucial', name: 'Crucial MX500', type: 'ssd', path: 'F:\\Projects', note: '', createdAt: t, updatedAt: t },
    { id: 's_wd_iso', name: 'WD Blue 1TB', type: 'hdd', path: 'E:\\ISO', note: 'Image installer.', createdAt: t, updatedAt: t },
    { id: 's_samsung980', name: 'Samsung 980', type: 'ssd', path: 'D:\\Media', note: '', createdAt: t, updatedAt: t },
    { id: 's_dropbox', name: 'Dropbox', type: 'cloud', path: 'https://www.dropbox.com', note: '', createdAt: t, updatedAt: t },
    { id: 's_seagate', name: 'Seagate 500GB', type: 'hdd', path: 'G:\\', note: 'Drive lama, jarang dinyalakan.', createdAt: t, updatedAt: t },
  ];
  const asset = (title, tags, notes, archived, copies) => ({
    id: uid(), title, tags, notes, archived, createdAt: t, updatedAt: t,
    copies: copies.map(([locationId, role, path]) => ({ locationId, role, path })),
  });
  const assets = [
    asset('Foto liburan Bali 2024', ['foto', '2024', 'liburan'], 'Album utama, 1.240 foto.', false, [['s_gdrive', 'primary', 'https://drive.google.com/drive/folders/1aBc...'], ['s_t7', 'secondary', 'D:\\Backup\\Foto\\Bali2024'], ['s_onedrive', 'offsite', 'https://onedrive.live.com/redir?resid=FOTO2024']]),
    asset('Dokumen kerja 2024', ['kerja', 'dokumen'], 'Kontrak, invoice, laporan.', false, [['s_wd_docs', 'primary', 'E:\\Docs\\2024'], ['s_gdrive_kerja', 'secondary', 'https://drive.google.com/drive/folders/1XyZ...']]),
    asset('Arsip proyek web', ['proyek', 'web'], 'Repo dan aset lama.', false, [['s_crucial', 'primary', 'F:\\Projects\\web-archive']]),
    asset('Installer Windows 11', ['iso', 'system'], 'ISO resmi.', false, [['s_wd_iso', 'primary', 'E:\\ISO\\Win11.iso']]),
    asset('Koleksi musik', ['musik', 'media'], '', false, [['s_samsung980', 'primary', 'D:\\Media\\Music'], ['s_dropbox', 'offsite', 'https://www.dropbox.com/home/Music']]),
    asset('Backup lama 2022', ['lama'], 'Akan dihapus.', true, [['s_seagate', 'primary', 'G:\\Old\\2022']]),
  ];
  return { version: 4, storage, assets, trash: [] };
}

function demoData() {
  const t = now();
  const storage = [
    { id: 's_gdrive', name: 'Google Drive', type: 'cloud', path: 'https://drive.google.com', domain: 'Google Drive · akun pribadi', note: 'Folder foto keluarga.', createdAt: t, updatedAt: t },
    { id: 's_t7', name: 'Samsung T7 1TB', type: 'ssd', path: 'D:\\Backup', note: 'SSD eksternal di meja kerja.', createdAt: t, updatedAt: t },
    { id: 's_onedrive', name: 'OneDrive', type: 'cloud', path: 'https://onedrive.live.com', domain: 'Microsoft · akun pribadi', note: 'Sinkron otomatis dari laptop.', createdAt: t, updatedAt: t },
    { id: 's_wd_docs', name: 'WD Blue 1TB', type: 'hdd', path: 'E:\\', note: 'HDD internal.', createdAt: t, updatedAt: t },
    { id: 's_gdrive_kerja', name: 'Google Drive Kerja', type: 'cloud', path: 'https://drive.google.com', domain: 'Google Drive · akun kantor', note: 'Akun kantor.', createdAt: t, updatedAt: t },
    { id: 's_crucial', name: 'Crucial MX500', type: 'ssd', path: 'F:\\Projects', note: '', createdAt: t, updatedAt: t },
    { id: 's_wd_iso', name: 'WD Blue 1TB', type: 'hdd', path: 'E:\\ISO', note: 'Image installer.', createdAt: t, updatedAt: t },
    { id: 's_samsung980', name: 'Samsung 980', type: 'ssd', path: 'D:\\Media', note: '', createdAt: t, updatedAt: t },
    { id: 's_dropbox', name: 'Dropbox', type: 'cloud', path: 'https://www.dropbox.com', note: '', createdAt: t, updatedAt: t },
    { id: 's_nas', name: 'NAS Rumah', type: 'nas', path: '\\\\nas\\backup', note: 'Rumah, 4TB.', createdAt: t, updatedAt: t },
  ];
  const cats = [
    ['Foto', 'foto'], ['Video', 'video'], ['Dokumen', 'dokumen'], ['Proyek', 'proyek'], ['Musik', 'musik'],
    ['Arsip', 'arsip'], ['Cadangan', 'cadangan'], ['Desain', 'desain'], ['Riset', 'riset'], ['Presentasi', 'presentasi'],
  ];
  const topics = ['Bali 2024', 'Kantor', 'Keluarga', 'Skripsi', 'Website', 'Liburan', 'Pajak', 'Podcast', 'Pribadi', 'Arsip 2023'];
  const notesPool = ['', 'Sinkron mingguan.', 'Perlu dicek ulang.', 'Versi final.', '', 'Salinan offsite di cloud.'];
  const counts = [3, 2, 0, 1, 4, 2, 3, 1, 0, 2, 3, 1, 2, 4, 0, 3, 2, 1, 3, 2];
  const assets = [];
  for (let i = 0; i < 50; i++) {
    const [cat, tag] = cats[i % cats.length];
    const topic = topics[i % topics.length];
    const n = counts[i % counts.length];
    const archived = i % 13 === 5;
    const copies = [];
    for (let k = 0; k < n; k++) {
      const s = storage[(i + k * 3) % storage.length];
      const role = k === 0 ? 'primary' : k === 2 ? 'offsite' : 'secondary';
      const base = s.path.replace(/[\\/]+$/, '');
      const path = s.type === 'cloud'
        ? `${base}/${tag}/${i + 1}`
        : `${base}\\${cat}\\${topic.replace(/\s+/g, '-')}\\${i + 1}`;
      copies.push({ locationId: s.id, role, path });
    }
    assets.push({
      id: uid(),
      title: `${cat} ${topic} ${i + 1}`,
      tags: [tag].concat(i % 3 === 0 ? ['penting'] : []).concat(i % 5 === 0 ? ['2024'] : []),
      notes: notesPool[i % notesPool.length],
      archived,
      createdAt: t,
      updatedAt: t,
      copies,
    });
  }
  return { version: 4, storage, assets, trash: [] };
}

/* ---------- helpers ---------- */
function getStorage(id) { return data.storage.find(s => s.id === id) || null; }
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function typeIcon(type) {
  return `<span class="type-ic" aria-hidden="true">${TYPE_ICON[type] || TYPE_ICON.other}</span>`;
}
function typeBadge(type) {
  return `<span class="type-badge ${TYPES.includes(type) ? type : 'other'}">${escapeHtml(TYPE_LABEL[type] || type)}</span>`;
}
function tagsHtml(tags) {
  return (tags || []).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('');
}
function tagDisplayHtml(tags) {
  const list = parseTags(tags);
  return list.length ? tagsHtml(list) : '<span class="tag tag-empty">' + t('aset.tambahTag') + '</span>';
}
function copyStatus(n) {
  const unit = t('aset.salinanUnit');
  if (n >= 3) return { cls: 'pos', text: `${n} ${unit}` };
  if (n === 2) return { cls: 'warn', text: `${n} ${unit}` };
  return { cls: 'neg', text: `${n} ${unit}` };
}
function assetCopies(a) {
  return (a.copies || []).map(c => ({
    locationId: c.locationId,
    role: ROLES.includes(c.role) ? c.role : 'primary',
    path: String(c.path || '').trim(),
    lastVerifiedAt: c.lastVerifiedAt || '',
    verifyStatus: c.verifyStatus === 'ok' || c.verifyStatus === 'failed' ? c.verifyStatus : '',
    storage: getStorage(c.locationId),
  })).filter(x => x.storage);
}
function compliance(a) {
  const rows = assetCopies(a);
  const core = complianceFor(rows.map(r => ({ type: r.storage.type, role: r.role, path: r.path, domain: r.storage.domain || '' })));
  return { ...core, rows };
}
const VERIFY_OVERDUE_DAYS = 90;
function copyVerifyState(copy) {
  if (copy.verifyStatus === 'failed') return 'failed';
  const ts = copy.lastVerifiedAt ? Date.parse(copy.lastVerifiedAt) : NaN;
  if (isNaN(ts)) return 'never';
  return (Date.now() - ts) > VERIFY_OVERDUE_DAYS * 24 * 60 * 60 * 1000 ? 'overdue' : 'ok';
}
function verifyStateHtml(copy) {
  const st = copyVerifyState(copy);
  let txt;
  if (st === 'failed') txt = t('verify.failed');
  else if (st === 'never') txt = t('verify.never');
  else if (st === 'overdue') txt = t('verify.overdue');
  else txt = t('verify.on').replace('{date}', new Date(copy.lastVerifiedAt).toLocaleDateString(lang === 'id' ? 'id-ID' : lang === 'zh' ? 'zh-CN' : 'en-US'));
  return `<span class="verify-state ${st}">${escapeHtml(txt)}</span>`;
}
function verifyAttentionCount() {
  let n = 0;
  for (const a of data.assets) {
    if (a.archived) continue;
    for (const r of assetCopies(a)) {
      if (!r.path) continue;
      if (copyVerifyState(r) !== 'ok') n++;
    }
  }
  return n;
}
function storageNamesSummary(a) {
  const names = [...new Set(assetCopies(a).map(r => r.storage.name))];
  return names.join(', ') || '-';
}
function storageChipsHtml(a) {
  const rows = assetCopies(a);
  const seen = new Set();
  const chips = [];
  for (const r of rows) {
    if (seen.has(r.locationId)) continue;
    seen.add(r.locationId);
    chips.push(`<button type="button" class="tag tag-btn" data-action="filter-storage" data-storage="${escapeHtml(r.locationId)}" title="${escapeHtml(t('filter.penyimpanan'))}">${escapeHtml(r.storage.name)}</button>`);
  }
  if (!chips.length) return '<span class="tag tag-empty">' + escapeHtml(t('csv.none')) + '</span>';
  return chips.join('');
}
function tagFilterChipsHtml(tags) {
  const list = parseTags(tags);
  if (!list.length) return '<span class="tag tag-empty">-</span>';
  return list.map(tag => `<button type="button" class="tag tag-btn" data-action="filter-tag" data-tag="${escapeHtml(tag)}" title="${escapeHtml(t('filter.tag'))}">${escapeHtml(tag)}</button>`).join('');
}
function riskReason(a) {
  const c = compliance(a);
  if (c.n === 0) return t('badge.noCopies');
  if (c.n === 1) return t('badge.singleCopy');
  if (c.n === 2) return c.hasOffsite ? t('badge.missingCopies') : t('badge.missingOffsite');
  if (c.domainConflict) return t('badge.sameDomain');
  if (c.media < 2) return t('badge.singleMedia');
  return t('badge.missingCopies');
}
function renderAttention() {
  const strip = $('#attentionStrip'), items = $('#attentionItems');
  if (!strip || !items) return;
  const risky = data.assets
    .filter(a => !a.archived && !compliance(a).ok)
    .sort((a, b) => compliance(a).n - compliance(b).n)
    .slice(0, 2);
  strip.hidden = risky.length === 0;
  if (!risky.length) { items.innerHTML = ''; return; }
  items.innerHTML = risky.map(a => `
    <span class="attention-item">
      <button type="button" class="card-link" data-action="detail" data-id="${escapeHtml(a.id)}">${escapeHtml(a.title)}</button>
      <span class="attention-reason">${escapeHtml(riskReason(a))}</span>
    </span>`).join('');
}
function roleSelectHtml(role, attrs, label) {
  return `<select class="input role-select" ${attrs} aria-label="${escapeHtml(label)}">
    ${ROLES.map(r => `<option value="${r}" ${role === r ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}
  </select>`;
}
function fillStorageSelect(sel, excludeIds) {
  if (!sel) return false;
  if (data.storage.length === 0) {
    sel.innerHTML = '';
    sel.disabled = true;
    return false;
  }
  const avail = data.storage.filter(s => !excludeIds.has(s.id));
  if (avail.length === 0) {
    sel.innerHTML = '<option value="">Semua lokasi sudah dipilih</option>';
    sel.disabled = true;
    return false;
  }
  sel.innerHTML = avail.map(s => {
    const meta = [TYPE_LABEL[s.type] || s.type, s.path].filter(Boolean).join(' · ');
    return `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}${meta ? ' · ' + escapeHtml(meta) : ''}</option>`;
  }).join('');
  sel.disabled = false;
  return true;
}

/* ---------- routing ---------- */
function setTopbarPage(view) {
  const pageLabel = $('#topbarPage');
  if (!pageLabel) return;
  const key = { bookmarks: 'nav.aset', storage: 'nav.lokasi', backup: 'nav.backup', archive: 'nav.arsip', trash: 'nav.sampah', settings: 'nav.pengaturan' }[view];
  pageLabel.textContent = key ? t(key) : '';
}
function setView(view) {
  currentView = view;
  $$('.view').forEach(v => { v.hidden = true; });
  const el = $('#view-' + view);
  if (el) el.hidden = false;
  $$('.nav-item[data-view]').forEach(a => {
    a.setAttribute('aria-current', a.dataset.view === view ? 'page' : 'false');
  });
  setTopbarPage(view);
  if (view === 'bookmarks') renderAssets();
  else if (view === 'storage') renderLocations();
  else if (view === 'archive') renderArchive();
  else if (view === 'backup') renderBackup();
  else if (view === 'trash') renderTrash();
  $('#sidebar').classList.remove('open');
}
function route() {
  const hash = location.hash.replace(/^#\/?/, '') || 'bookmarks';
  const view = ['bookmarks', 'storage', 'backup', 'archive', 'settings', 'trash'].includes(hash) ? hash : 'bookmarks';
  setView(view);
}
window.addEventListener('hashchange', route);

function refreshCurrent() {
  if (currentView === 'bookmarks') renderAssets();
  else if (currentView === 'storage') renderLocations();
  else if (currentView === 'archive') renderArchive();
  else if (currentView === 'backup') renderBackup();
  else if (currentView === 'trash') renderTrash();
}

/* ---------- assets view ---------- */
function renderKpis() {
  const active = data.assets.filter(a => !a.archived);
  const copies = active.reduce((s, a) => s + countCopies(a), 0);
  const ok = active.filter(a => compliance(a).ok).length;
  const incomplete = active.length - ok;
  $('#kpiTotal').textContent = active.length;
  $('#kpiOk').textContent = ok;
  $('#kpiPartial').textContent = incomplete;
  $('#kpiCopies').textContent = copies;
  const link = $('#kpiPartialLink');
  if (link) {
    link.hidden = incomplete === 0;
    link.textContent = t('kpi.seeIncomplete').replace('{n}', String(incomplete));
  }
}

function getFilteredAssets() {
  const q = ($('#searchInput')?.value || '').trim().toLowerCase();
  const tag = ($('#tagFilter')?.value || '');
  const storageId = ($('#storageFilter')?.value || '');
  const copySel = ($('#copyFilter')?.value || '');
  return data.assets.filter(a => {
    if (a.archived) return false;
    if (tag && !(a.tags || []).includes(tag)) return false;
    if (storageId && !assetCopies(a).some(r => r.locationId === storageId)) return false;
    if (copySel) {
      const n = countCopies(a);
      if (copySel === '3+') { if (n < 3) return false; }
      else if (n !== Number(copySel)) return false;
    }
    if (q) {
      const locs = assetCopies(a).map(r => `${r.storage.name} ${r.storage.path} ${r.path} ${TYPE_LABEL[r.storage.type]} ${r.storage.note}`);
      const hay = [a.title, (a.tags || []).join(' '), a.notes, locs.join(' ')].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/* ---------- sortable table columns ---------- */
let sortKey = null;
let sortDir = 1;
function countCopies(a) {
  return compliance(a).n;
}
function compareSort(a, b) {
  let c = 0;
  switch (sortKey) {
    case 'title':
      c = String(a.title || '').toLowerCase().localeCompare(String(b.title || '').toLowerCase());
      break;
    case 'copies':
      c = countCopies(a) - countCopies(b);
      break;
    case 'storage':
      c = storageNamesSummary(a).localeCompare(storageNamesSummary(b));
      break;
    case 'tags':
      c = (a.tags || []).join(' ').localeCompare((b.tags || []).join(' '));
      break;
    case 'status': {
      const ca = compliance(a), cb = compliance(b);
      if (ca.ok !== cb.ok) c = ca.ok ? 1 : -1;
      else c = countCopies(a) - countCopies(b);
      break;
    }
  }
  if (c === 0) c = String(a.title || '').localeCompare(String(b.title || ''));
  return c * (sortDir === 1 ? 1 : -1);
}
function sortRows(rows) {
  if (!sortKey) return rows;
  return [...rows].sort(compareSort);
}
function setSort(key) {
  if (sortKey === key) {
    sortDir = sortDir === 1 ? -1 : 1;
  } else {
    sortKey = key;
    sortDir = 1;
  }
  document.querySelectorAll('[data-sort]').forEach(th => {
    const ind = th.querySelector('.sort-ind');
    if (th.dataset.sort === key) {
      if (th.tagName === 'TH') th.setAttribute('aria-sort', sortDir === 1 ? 'ascending' : 'descending');
      if (ind) ind.textContent = sortDir === 1 ? ' ▲' : ' ▼';
    } else {
      if (th.tagName === 'TH') th.setAttribute('aria-sort', 'none');
      if (ind) ind.textContent = '';
    }
  });
  if (currentView === 'bookmarks') { pageState.bookmarks = 1; renderAssets(); }
  else if (currentView === 'archive') { pageState.archive = 1; renderArchive(); }
}
document.addEventListener('click', (e) => {
  const th = e.target.closest('[data-sort]');
  if (th) {
    e.preventDefault();
    setSort(th.dataset.sort);
  }
});

/* ---------- pagination ---------- */
const PAGE_SIZE = 10;
const pageState = { bookmarks: 1, storage: 1, archive: 1, trash: 1, backup: 1 };
/* ---------- selection (Gmail-style) ---------- */
const selection = { bookmarks: new Set(), storage: new Set(), archive: new Set(), trash: new Set() };
const viewportIds = { bookmarks: [], storage: [], archive: [], trash: [] };
function selectCell(view, id, label) {
  const on = selection[view].has(id) ? ' checked' : '';
  return `<td class="select-col" data-label="${escapeHtml(t('aset.pilih'))}"><input type="checkbox" class="gmail-check" data-select="${view}" data-id="${escapeHtml(id)}" aria-label="${escapeHtml(t('aset.pilih') + ' ' + label)}"${on}></td>`;
}
function pruneSelection(view, ids) {
  const keep = new Set(ids);
  for (const id of [...selection[view]]) if (!keep.has(id)) selection[view].delete(id);
}
function updateSelectAll(view) {
  const el = document.querySelector(`input[data-selectall="${view}"]`);
  if (!el) return;
  const ids = viewportIds[view];
  const n = ids.filter(id => selection[view].has(id)).length;
  el.checked = ids.length > 0 && n === ids.length;
  el.indeterminate = n > 0 && n < ids.length;
}
const bulkActions = {
  bookmarks: [
    { action: 'bulk-verify', label: t('bulk.verify') },
    { action: 'bulk-archive', label: t('bulk.arsip') },
    { action: 'bulk-delete', label: t('action.hapus'), cls: 'danger' },
  ],
  storage: [{ action: 'bulk-delstorage', label: t('action.hapus'), cls: 'danger' }],
  archive: [
    { action: 'bulk-unarchive', label: t('action.pulihkan') },
    { action: 'bulk-delete', label: t('action.hapus'), cls: 'danger' },
  ],
  trash: [
    { action: 'bulk-restore', label: t('action.pulihkan') },
    { action: 'bulk-permanent', label: t('action.permanent'), cls: 'danger' },
  ],
};
function renderBulk(elId, view) {
  const el = document.getElementById(elId);
  if (!el) return;
  const n = selection[view].size;
  if (n === 0) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  el.innerHTML = `<span class="bulk-count">${t('bulk.dipilih').replace('N', n)}</span>` +
    bulkActions[view].map(a => `<button class="bulk-btn ${a.cls || ''}" data-action="${a.action}" data-view="${view}" type="button">${a.label}</button>`).join('') +
    `<button class="bulk-btn clear" data-action="bulk-clear" data-view="${view}" type="button">${t('action.batal')}</button>`;
}
let undoState = null;
function takeUndoSnapshot() {
  try { undoState = JSON.parse(JSON.stringify(data)); } catch (e) { undoState = null; }
}
function applyUndo() {
  if (!undoState) return;
  data = normalizeState(undoState);
  undoState = null;
  save();
  refreshCurrent();
  updateLastExportInfo();
  showToast(t('undo.done'));
}
function handleBulk(action, view) {
  if (action === 'bulk-clear') { selection[view].clear(); refreshCurrent(); return; }
  const ids = [...selection[view]];
  if (!ids.length) return;
  takeUndoSnapshot();
  if (action === 'bulk-verify') {
    data.assets.forEach(a => {
      if (!ids.includes(a.id)) return;
      let changed = false;
      (a.copies || []).forEach(c => {
        if (!String(c.path || '').trim()) return;
        c.verifyStatus = 'ok';
        c.lastVerifiedAt = now();
        changed = true;
      });
      if (changed) a.updatedAt = now();
    });
    save();
  } else if (action === 'bulk-archive') {
    data.assets.forEach(a => { if (ids.includes(a.id) && !a.archived) { a.archived = true; a.updatedAt = now(); } });
    save();
  } else if (action === 'bulk-unarchive') {
    data.assets.forEach(a => { if (ids.includes(a.id) && a.archived) { a.archived = false; a.updatedAt = now(); } });
    save();
  } else if (action === 'bulk-delete') {
    ids.forEach(id => {
      const a = data.assets.find(x => x.id === id);
      if (!a) return;
      data.assets = data.assets.filter(x => x.id !== id);
      data.trash.push({ kind: 'asset', id: a.id, trashedAt: now(), name: a.title, payload: a });
    });
    save();
  } else if (action === 'bulk-delstorage') {
    ids.forEach(id => {
      const s = getStorage(id);
      if (!s) return;
      data.trash.push({ kind: 'storage', id: s.id, trashedAt: now(), name: s.name, payload: s });
      data.storage = data.storage.filter(x => x.id !== id);
      data.assets.forEach(a => {
        if ((a.copies || []).some(c => c.locationId === id)) {
          a.copies = a.copies.filter(c => c.locationId !== id);
          a.updatedAt = now();
        }
      });
    });
    save();
  } else if (action === 'bulk-restore') {
    ids.forEach(id => {
      const entry = data.trash.find(x => x.id === id);
      if (entry) restoreTrashEntry(entry);
    });
  } else if (action === 'bulk-permanent') {
    data.trash = data.trash.filter(x => !ids.includes(x.id));
    save();
  }
  selection[view].clear();
  refreshCurrent();
  if (undoState) {
    showToast(t('bulk.done').replace('{n}', String(ids.length)), '', { label: t('undo.action'), onAction: applyUndo, duration: 8000 });
  }
}
function pageSlice(view, rows, size) {
  const pageSize = size || PAGE_SIZE;
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  let page = Number(pageState[view]) || 1;
  if (page > pages) page = pages;
  if (page < 1) page = 1;
  pageState[view] = page;
  const start = (page - 1) * pageSize;
  return { rows: rows.slice(start, start + pageSize), page, pages, total, start, size: pageSize };
}
function renderPager(elId, view, m) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (m.pages <= 1) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  const from = m.start + 1;
  const to = Math.min(m.start + (m.size || PAGE_SIZE), m.total);
  el.innerHTML = `
    <span class="pager-info">${from}–${to} ${t('pager.of')} ${m.total}</span>
    <button class="pager-btn" data-action="page" data-view="${view}" data-page="${m.page - 1}" type="button" ${m.page <= 1 ? 'disabled' : ''} aria-label="${t('pager.prevAria')}">${t('pager.prev')}</button>
    <span class="pager-info">${m.page} / ${m.pages}</span>
    <button class="pager-btn" data-action="page" data-view="${view}" data-page="${m.page + 1}" type="button" ${m.page >= m.pages ? 'disabled' : ''} aria-label="${t('pager.nextAria')}">${t('pager.next')}</button>
  `;
}

let viewMode = 'details';
try { const savedMode = localStorage.getItem('vault.viewMode'); if (['details', 'list', 'cards'].includes(savedMode)) viewMode = savedMode; } catch (e) {}
function syncViewModeButtons() {
  $$('#viewModeSwitch [data-view-mode]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.viewMode === viewMode)));
}
function setViewMode(mode) {
  viewMode = mode;
  try { localStorage.setItem('vault.viewMode', mode); } catch (e) {}
  syncViewModeButtons();
  if (currentView === 'bookmarks') renderAssets();
}
function selectCheckboxHtml(a, cls) {
  const on = selection.bookmarks.has(a.id) ? ' checked' : '';
  return '<input type="checkbox" class="gmail-check' + (cls ? ' ' + cls : '') + '" data-select="bookmarks" data-id="' + escapeHtml(a.id) + '" aria-label="' + escapeHtml('Pilih ' + a.title) + '"' + on + '>';
}
function cardBadge(a) {
  const c = compliance(a);
  const unit = t('aset.salinanUnit');
  let tone, reasonKey;
  if (c.ok) { tone = 'pos'; reasonKey = 'badge.healthy'; }
  else if (c.n === 0) { tone = 'neg'; reasonKey = 'badge.noCopies'; }
  else if (c.n === 1) { tone = 'neg'; reasonKey = 'badge.singleCopy'; }
  else if (c.n === 2) { tone = 'warn'; reasonKey = c.hasOffsite ? 'badge.missingCopies' : 'badge.missingOffsite'; }
  else if (c.domainConflict) { tone = 'neg'; reasonKey = 'badge.sameDomain'; }
  else if (c.media < 2) { tone = 'warn'; reasonKey = 'badge.singleMedia'; }
  else { tone = 'warn'; reasonKey = 'badge.missingCopies'; }
  const icon = tone === 'pos'
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M5 12.5l4 4L19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    : tone === 'warn'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M12 3L2.5 20h19L12 3z" stroke-linejoin="round"/><path d="M12 10v4M12 17.5h.01" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01" stroke-linecap="round"/></svg>';
  return { tone, icon, text: c.n + ' ' + unit + ' · ' + t(reasonKey) };
}
function closeCardMenus() {
  $$('.asset-card-menu, .loc-card-menu').forEach(m => { m.hidden = true; });
  $$('[data-action="cardmenu"], [data-action="locmenu"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
}
function toggleCardMenu(btn) {
  const menu = btn.parentElement.querySelector('.asset-card-menu, .loc-card-menu');
  if (!menu) return;
  const opening = menu.hidden;
  closeCardMenus();
  menu.hidden = !opening;
  btn.setAttribute('aria-expanded', String(opening));
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeCardMenus();
});
const viewModeSwitchEl = $('#viewModeSwitch');
if (viewModeSwitchEl) viewModeSwitchEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-view-mode]');
  if (btn) setViewMode(btn.dataset.viewMode);
});
syncViewModeButtons();
function assetTileHtml(a) {
  const c = compliance(a);
  const st = copyStatus(c.n);
  const sel = selection.bookmarks.has(a.id) ? ' is-selected' : '';
  const primary = c.rows.find(r => r.role === 'primary') || c.rows[0];
  const icon = primary ? typeIcon(primary.storage.type) : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M6 2h9l5 5v15a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" stroke-linejoin="round"/><path d="M14 2v6h6"/></svg>';
  return '<div class="asset-tile' + sel + '">' +
    '<span class="asset-tile-check-wrap">' + selectCheckboxHtml(a, 'asset-tile-check') + '</span>' +
    '<span class="asset-tile-icon">' + icon + '</span>' +
    '<span class="asset-tile-main">' +
      '<button type="button" class="asset-tile-name" data-action="detail" data-id="' + escapeHtml(a.id) + '">' + escapeHtml(a.title) + '</button>' +
      '<span class="asset-tile-sub st-' + st.cls + '">' + escapeHtml(st.text) + '</span>' +
    '</span>' +
    '<span class="asset-card-menu-wrap asset-tile-menu">' +
      '<button type="button" class="asset-card-menu-btn" data-action="cardmenu" aria-haspopup="menu" aria-expanded="false" aria-label="' + escapeHtml(t('card.menu')) + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>' +
      '<span class="asset-card-menu" role="menu" hidden>' +
                '<button type="button" role="menuitem" data-action="archive" data-id="' + escapeHtml(a.id) + '">' + t('action.arsip') + '</button>' +
        '<button type="button" role="menuitem" class="danger" data-action="delete" data-id="' + escapeHtml(a.id) + '">' + t('action.hapus') + '</button>' +
      '</span>' +
    '</span>' +
    '</div>';
}
function assetCardHtml(a) {
  const c = compliance(a);
  const badge = cardBadge(a);
  const accent = badge.tone === 'neg' ? ' st-risk' : badge.tone === 'warn' ? ' st-warn' : '';
  const sel = selection.bookmarks.has(a.id) ? ' is-selected' : '';
  const copiesInner = c.rows.length
    ? c.rows.slice(0, 3).map(r => '<div class="asset-card-copy">' + typeIcon(r.storage.type) + '<span class="asset-card-copy-name">' + escapeHtml(r.storage.name) + '</span><span class="asset-card-copy-role">' + escapeHtml((ROLE_LABEL[r.role] || '').toLowerCase()) + '</span></div>').join('') + (c.rows.length > 3 ? '<div class="asset-card-more">+' + (c.rows.length - 3) + ' ' + escapeHtml(t('loc.moreSuffix')) + '</div>' : '')
    : '<div class="sub">' + escapeHtml(t('aset.nosal')) + '</div>';
  const fmtDate = (v) => v ? new Date(v).toLocaleDateString(lang === 'id' ? 'id-ID' : lang === 'zh' ? 'zh-CN' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
  const createdText = fmtDate(a.createdAt);
  const editedText = fmtDate(a.updatedAt || a.createdAt);
  const tags = a.tags || [];
  const tagsInner = tagsHtml(tags.slice(0, 3)) + (tags.length > 3 ? '<span class="tag">+' + (tags.length - 3) + '</span>' : '');
  return '<div class="asset-card' + accent + sel + '">' +
    '<span class="asset-card-check-wrap">' + selectCheckboxHtml(a, 'asset-card-check') + '</span>' +
    '<div class="asset-card-top">' +
      '<button type="button" class="asset-card-title" data-action="detail" data-id="' + escapeHtml(a.id) + '">' + escapeHtml(a.title) + '</button>' +
      '<span class="asset-card-menu-wrap">' +
        '<button type="button" class="asset-card-menu-btn" data-action="cardmenu" aria-haspopup="menu" aria-expanded="false" aria-label="' + escapeHtml(t('card.menu')) + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>' +
        '<span class="asset-card-menu" role="menu" hidden>' +
          '<button type="button" role="menuitem" data-action="archive" data-id="' + escapeHtml(a.id) + '">' + t('action.arsip') + '</button>' +
          '<button type="button" role="menuitem" class="danger" data-action="delete" data-id="' + escapeHtml(a.id) + '">' + t('action.hapus') + '</button>' +
        '</span>' +
      '</span>' +
    '</div>' +
    (a.notes ? '<div class="sub asset-card-notes">' + escapeHtml(a.notes) + '</div>' : '') +
    '<div><span class="pill ' + badge.tone + '">' + badge.icon + '<span>' + escapeHtml(badge.text) + '</span></span></div>' +
    '<div class="asset-card-copies">' + copiesInner + '</div>' +
    (tags.length ? '<div class="asset-card-tags">' + tagsInner + '</div>' : '') +
    '<div class="asset-card-footer">' +
      '<span class="asset-card-date">' + escapeHtml(t('card.added')) + ' ' + escapeHtml(createdText) + (createdText !== editedText ? ' · ' + escapeHtml(t('card.edited')) + ' ' + escapeHtml(editedText) : '') + '</span>' +
      '<button type="button" class="asset-card-detail" data-action="detail" data-id="' + escapeHtml(a.id) + '">' + t('act.detail') + '</button>' +
    '</div>' +
    '</div>';
}
let pendingStorageFilter = null;
function renderAssets() {
  renderKpis();
  renderAttention();
  populateTagFilter();
  populateStorageFilter();
  if (pendingStorageFilter) {
    const sf = $('#storageFilter');
    if (sf) sf.value = pendingStorageFilter;
    pendingStorageFilter = null;
  }
  const filtered = sortRows(getFilteredAssets());
  const pageSize = viewMode === 'cards' ? 24 : viewMode === 'list' ? 60 : PAGE_SIZE;
  const m = pageSlice('bookmarks', filtered, pageSize);
  const rows = m.rows;
  pruneSelection('bookmarks', data.assets.filter(a => !a.archived).map(a => a.id));
  viewportIds.bookmarks = m.rows.map(a => a.id);
  const tbody = $('#assetRows');
  const tableWrap = $('#assetTableWrap');
  const listView = $('#assetListView');
  const cardsView = $('#assetCardsView');
  const sortbar = $('#assetSortbar');
  if (tableWrap) tableWrap.hidden = viewMode !== 'details';
  if (listView) listView.hidden = viewMode !== 'list';
  if (cardsView) cardsView.hidden = viewMode !== 'cards';
  if (sortbar) sortbar.hidden = !(viewMode === 'list' || viewMode === 'cards');
  if (viewMode === 'list') {
    const listBody = $('#assetListBody');
    if (listBody) {
      listBody.classList.toggle('bulk-active', selection.bookmarks.size > 0);
      listBody.innerHTML = rows.map(a => assetTileHtml(a)).join('');
    }
  } else if (viewMode === 'cards') {
    if (cardsView) {
      cardsView.classList.toggle('bulk-active', selection.bookmarks.size > 0);
      cardsView.innerHTML = rows.map(a => assetCardHtml(a)).join('');
    }
  } else {
  tbody.innerHTML = rows.map(a => {
    const c = compliance(a);
    const st = copyStatus(c.n);
    return `
    <tr${selection.bookmarks.has(a.id) ? ' class="is-selected"' : ''}>
      ${selectCell('bookmarks', a.id, a.title)}
      <td class="cell-name" data-label="${escapeHtml(t('aset.nama'))}">
        <button class="card-link" data-action="detail" data-id="${a.id}" type="button" style="font-weight:500;">${escapeHtml(a.title)}</button>
        ${a.notes ? `<span class="sub">${escapeHtml(a.notes)}</span>` : ''}
      </td>
      <td data-label="${escapeHtml(t('aset.salinan'))}"><span class="pill ${st.cls}">${st.text}</span></td>
      <td data-label="${escapeHtml(t('aset.penyimpanan'))}">${storageChipsHtml(a)}</td>
      <td data-label="${escapeHtml(t('aset.tag'))}">${tagFilterChipsHtml(a.tags)}</td>
      <td class="n" data-label="${escapeHtml(t('aset.aksi'))}">
        <span class="row-actions">
          <button class="action-btn" data-action="archive" data-id="${a.id}" type="button">${t('action.arsip')}</button>
          <button class="action-btn danger" data-action="delete" data-id="${a.id}" type="button">${t('action.hapus')}</button>
        </span>
      </td>
    </tr>
  `;
  }).join('');
  }
  const activeCount = data.assets.filter(a => !a.archived).length;
  const empty = $('#emptyAssets');
  empty.hidden = rows.length > 0;
  empty.textContent = activeCount === 0 ? t('empty.aset') : t('empty.tidakCocok');
  $('#resultCount').textContent = tn('meta.aset', filtered.length);
  $('#activeMeta').textContent = tn('meta.aktif', activeCount);
  renderPager('assetPager', 'bookmarks', m);
  updateSelectAll('bookmarks');
  renderBulk('assetBulk', 'bookmarks');
}

function populateTagFilter() {
  const sel = $('#tagFilter');
  if (!sel) return;
  const tags = [...new Set(data.assets.flatMap(a => a.tags || []))].sort();
  const current = sel.value;
  sel.innerHTML = '<option value="">' + t('filter.tag') + '</option>' + tags.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
  if (tags.includes(current)) sel.value = current;
  const dl = $('#tagSuggestions');
  if (dl) {
    dl.replaceChildren();
    tags.forEach(tag => {
      const o = document.createElement('option');
      o.value = tag;
      dl.appendChild(o);
    });
  }
}

/* ---------- tag manager: rename, merge and delete tags across every asset ---------- */
function tagUsage() {
  const map = new Map();
  data.assets.forEach(a => (a.tags || []).forEach(tag => map.set(tag, (map.get(tag) || 0) + 1)));
  return map;
}
function renderTagManager() {
  const list = $('#tagManagerList');
  const empty = $('#tagManagerEmpty');
  if (!list) return;
  const usage = [...tagUsage().entries()].sort((a, b) => a[0].localeCompare(b[0]));
  if (empty) empty.hidden = usage.length > 0;
  list.innerHTML = usage.map(([tag, n]) => `
    <div class="tag-manager-row" data-tag="${escapeHtml(tag)}">
      <span class="tag">${escapeHtml(tag)}</span>
      <span class="sub">${escapeHtml(t('tags.count').replace('{n}', String(n)))}</span>
      <span class="tag-manager-actions">
        <button type="button" class="btn btn-sm" data-tag-action="rename">${t('tags.rename')}</button>
        <button type="button" class="btn btn-sm" data-tag-action="delete">${t('tags.delete')}</button>
      </span>
    </div>`).join('');
}
function openTagManager() {
  renderTagManager();
  $('#tagModalBackdrop').hidden = false;
  activateModalTrap($('#tagModalBackdrop'));
}
function closeTagManager() {
  $('#tagModalBackdrop').hidden = true;
  deactivateModalTrap($('#tagModalBackdrop'));
}
function renameTag(oldTag, rawNew) {
  const next = parseTags([rawNew])[0];
  if (!next || next === oldTag) return false;
  data.assets.forEach(a => {
    if (!(a.tags || []).includes(oldTag)) return;
    a.tags = parseTags(a.tags.map(tag => tag === oldTag ? next : tag));
    a.updatedAt = now();
  });
  save();
  return true;
}
function deleteTag(tag) {
  const n = tagUsage().get(tag) || 0;
  if (!n) return false;
  if (!confirm(t('tags.deleteConfirm').replace('{tag}', tag).replace('{n}', String(n)))) return false;
  data.assets.forEach(a => {
    if (!(a.tags || []).includes(tag)) return;
    a.tags = (a.tags || []).filter(x => x !== tag);
    a.updatedAt = now();
  });
  save();
  return true;
}
function afterTagChange(message) {
  populateTagFilter();
  refreshCurrent();
  renderTagManager();
  showToast(message);
}
$('#tagModalClose').addEventListener('click', closeTagManager);
$('#tagModalBackdrop').addEventListener('click', (e) => { if (e.target.id === 'tagModalBackdrop') closeTagManager(); });
$('#tagManagerList').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-tag-action]');
  if (!btn) return;
  const row = btn.closest('.tag-manager-row');
  if (!row) return;
  const tag = row.dataset.tag;
  const action = btn.dataset.tagAction;
  if (action === 'rename') {
    row.innerHTML = `
      <input class="input tag-manager-input" type="text" value="${escapeHtml(tag)}" aria-label="${escapeHtml(t('tags.rename'))}">
      <span class="tag-manager-actions">
        <button type="button" class="btn btn-sm btn-primary" data-tag-action="save">${t('tags.save')}</button>
        <button type="button" class="btn btn-sm" data-tag-action="cancel">${t('tags.cancel')}</button>
      </span>`;
    const input = row.querySelector('.tag-manager-input');
    if (input) { input.focus(); input.select(); }
  } else if (action === 'save') {
    const input = row.querySelector('.tag-manager-input');
    if (input && renameTag(tag, input.value)) afterTagChange(t('tags.renamed'));
    else renderTagManager();
  } else if (action === 'cancel') {
    renderTagManager();
  } else if (action === 'delete') {
    if (deleteTag(tag)) afterTagChange(t('tags.deleted'));
  }
});
$('#tagManagerList').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== 'Escape') return;
  const input = e.target.closest('.tag-manager-input');
  if (!input) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const row = input.closest('.tag-manager-row');
  if (e.key === 'Escape') { renderTagManager(); return; }
  const tag = row.dataset.tag;
  if (renameTag(tag, input.value)) afterTagChange(t('tags.renamed'));
  else renderTagManager();
});

/* ---------- command palette (Ctrl+K): jump to a page, asset or storage ---------- */
let paletteItemsCache = [];
let paletteIndex = 0;
function paletteEntries() {
  const pages = [
    { label: t('nav.aset'), view: 'bookmarks' },
    { label: t('nav.lokasi'), view: 'storage' },
    { label: t('nav.backup'), view: 'backup' },
    { label: t('nav.arsip'), view: 'archive' },
    { label: t('nav.sampah'), view: 'trash' },
    { label: t('nav.pengaturan'), view: 'settings' },
  ];
  const out = pages.map(p => ({ kind: 'page', label: p.label, sub: '', action: () => { location.hash = '#/' + p.view; } }));
  data.assets.forEach(a => out.push({
    kind: 'asset', label: a.title, sub: (a.tags || []).join(', '),
    action: () => openDetail(a.id),
  }));
  data.storage.forEach(s => out.push({
    kind: 'storage', label: s.name,
    sub: [TYPE_LABEL[s.type] || s.type, s.path].filter(Boolean).join(' · '),
    action: () => {
      const q = $('#locSearch');
      if (q) { q.value = s.name; pageState.storage = 1; }
      location.hash = '#/storage';
    },
  }));
  return out;
}
function renderPalette(query) {
  const needle = String(query || '').trim().toLowerCase();
  const all = paletteEntries();
  paletteItemsCache = (needle ? all.filter(e => (e.label + ' ' + e.sub).toLowerCase().includes(needle)) : all).slice(0, 12);
  if (paletteIndex >= paletteItemsCache.length) paletteIndex = 0;
  const list = $('#paletteList');
  if (!list) return;
  const none = $('#paletteNone');
  if (none) none.hidden = paletteItemsCache.length > 0;
  list.innerHTML = paletteItemsCache.map((e, i) => `
    <button type="button" role="option" class="palette-item${i === paletteIndex ? ' is-active' : ''}" data-palette-index="${i}" aria-selected="${i === paletteIndex}">
      <span class="palette-kind">${escapeHtml(t('palette.' + e.kind))}</span>
      <span class="palette-label">${escapeHtml(e.label)}</span>
      ${e.sub ? `<span class="palette-sub">${escapeHtml(e.sub)}</span>` : ''}
    </button>`).join('');
}
function openPalette() {
  const backdrop = $('#paletteBackdrop');
  if (!backdrop || !backdrop.hidden) return;
  paletteIndex = 0;
  $('#paletteInput').value = '';
  renderPalette('');
  backdrop.hidden = false;
  activateModalTrap(backdrop);
  $('#paletteInput').focus();
}
function closePalette() {
  const backdrop = $('#paletteBackdrop');
  if (!backdrop) return;
  backdrop.hidden = true;
  deactivateModalTrap(backdrop);
}
function runPalette(i) {
  const entry = paletteItemsCache[i];
  if (!entry) return;
  closePalette();
  entry.action();
}
$('#paletteBtn').addEventListener('click', openPalette);
$('#paletteClose').addEventListener('click', closePalette);
$('#paletteBackdrop').addEventListener('click', (e) => { if (e.target.id === 'paletteBackdrop') closePalette(); });
$('#paletteList').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-palette-index]');
  if (btn) runPalette(Number(btn.dataset.paletteIndex));
});
$('#paletteInput').addEventListener('input', (e) => { paletteIndex = 0; renderPalette(e.target.value); });
$('#paletteInput').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); paletteIndex = Math.min(paletteIndex + 1, paletteItemsCache.length - 1); renderPalette(e.target.value); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); paletteIndex = Math.max(paletteIndex - 1, 0); renderPalette(e.target.value); }
  else if (e.key === 'Enter') { e.preventDefault(); runPalette(paletteIndex); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePalette(); }
});
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openPalette(); }
});

function populateStorageFilter() {
  const sel = $('#storageFilter');
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = '<option value="">' + t('filter.penyimpanan') + '</option>' + data.storage.map(s => {
    const label = s.name + (s.path ? ' · ' + s.path : '');
    return `<option value="${escapeHtml(s.id)}">${escapeHtml(label)}</option>`;
  }).join('');
  if (data.storage.some(s => s.id === current)) sel.value = current;
}

function renderArchive() {
  const filtered = sortRows(data.assets.filter(a => a.archived));
  const m = pageSlice('archive', filtered);
  const rows = m.rows;
  pruneSelection('archive', data.assets.filter(a => a.archived).map(a => a.id));
  viewportIds.archive = m.rows.map(a => a.id);
  const tbody = $('#archiveRows');
  tbody.innerHTML = rows.map(a => {
    const c = compliance(a);
    const st = copyStatus(c.n);
    return `
    <tr${selection.archive.has(a.id) ? ' class="is-selected"' : ''}>
      ${selectCell('archive', a.id, a.title)}
      <td class="cell-name" data-label="${escapeHtml(t('aset.nama'))}"><span style="font-weight:500;">${escapeHtml(a.title)}</span></td>
      <td data-label="${escapeHtml(t('aset.salinan'))}"><span class="pill ${st.cls}">${st.text}</span></td>
      <td data-label="${escapeHtml(t('aset.penyimpanan'))}">${storageChipsHtml(a)}</td>
      <td class="n" data-label="${escapeHtml(t('aset.aksi'))}">
        <button class="action-btn" data-action="unarchive" data-id="${a.id}" type="button">${t('action.pulihkan')}</button>
        <button class="action-btn danger" data-action="delete" data-id="${a.id}" type="button">${t('action.hapus')}</button>
      </td>
    </tr>
  `;
  }).join('');
  const empty = $('#emptyArchive');
  empty.hidden = rows.length > 0;
  $('#archiveMeta').textContent = tn('meta.terarsip', filtered.length);
  renderPager('archivePager', 'archive', m);
  updateSelectAll('archive');
  renderBulk('archiveBulk', 'archive');
}

/* ---------- trash view ---------- */
function restoreTrashEntry(e) {
  const entry = data.trash.find(x => x.id === e.id && x.kind === e.kind);
  if (!entry) return;
  if (e.kind === 'asset') {
    if (!data.assets.some(a => a.id === e.id)) {
      const payload = entry.payload || { id: e.id, title: entry.name || 'Tanpa judul', tags: [], notes: '', archived: false, createdAt: now(), updatedAt: now(), copies: [] };
      payload.id = payload.id || e.id;
      data.assets.push(payload);
    }
    data.trash = data.trash.filter(x => !(x.id === e.id && x.kind === 'asset'));
    save(); refreshCurrent();
  } else if (e.kind === 'storage') {
    if (!getStorage(e.id)) {
      const payload = entry.payload || { id: e.id, name: entry.name || 'Lokasi tanpa nama', type: 'other', path: '', note: '', createdAt: now(), updatedAt: now() };
      payload.id = payload.id || e.id;
      data.storage.push(payload);
    }
    data.trash = data.trash.filter(x => !(x.id === e.id && x.kind === 'storage'));
    save(); refreshCurrent();
  }
}
function renderTrash() {
  const all = [...data.trash].sort((a, b) => new Date(b.trashedAt || 0).getTime() - new Date(a.trashedAt || 0).getTime());
  const m = pageSlice('trash', all);
  const entries = m.rows;
  pruneSelection('trash', data.trash.map(e => e.id));
  viewportIds.trash = m.rows.map(e => e.id);
  const tbody = $('#trashRows');
  tbody.innerHTML = entries.map(e => {
    const name = e.name || (e.kind === 'asset'
      ? (data.assets.find(a => a.id === e.id)?.title || '(aset yang sudah dihapus)')
      : (getStorage(e.id)?.name || '(lokasi yang sudah dihapus)'));
    return `
    <tr${selection.trash.has(e.id) ? ' class="is-selected"' : ''}>
      ${selectCell('trash', e.id, name)}
      <td class="cell-name" data-label="${escapeHtml(t('tr.nama'))}">${escapeHtml(name)}</td>
      <td data-label="${escapeHtml(t('tr.dihapus'))}">${new Date(e.trashedAt || 0).toLocaleDateString()}</td>
      <td class="n" data-label="${escapeHtml(t('aset.aksi'))}">
        <button class="action-btn" data-action="restore" data-kind="${e.kind}" data-id="${e.id}" type="button">${t('action.pulihkan')}</button>
        <button class="action-btn danger" data-action="permanent" data-kind="${e.kind}" data-id="${e.id}" type="button">${t('action.permanent')}</button>
      </td>
    </tr>`;
  }).join('');
  const empty = $('#emptyTrash');
  empty.hidden = entries.length > 0;
  $('#trashMeta').textContent = tn('meta.item', all.length);
  renderPager('trashPager', 'trash', m);
  updateSelectAll('trash');
  renderBulk('trashBulk', 'trash');
}

/* ---------- storage view ---------- */
let locViewMode = 'details';
try { const savedLocMode = localStorage.getItem('vault.storageViewMode'); if (['details', 'cards'].includes(savedLocMode)) locViewMode = savedLocMode; } catch (e) {}
function syncLocViewButtons() {
  $$('#storageViewSwitch [data-storage-mode]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.storageMode === locViewMode)));
}
function setLocViewMode(mode) {
  locViewMode = mode;
  try { localStorage.setItem('vault.storageViewMode', mode); } catch (e) {}
  syncLocViewButtons();
  if (currentView === 'storage') renderLocations();
}
const storageViewSwitchEl = $('#storageViewSwitch');
if (storageViewSwitchEl) storageViewSwitchEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-storage-mode]');
  if (btn) setLocViewMode(btn.dataset.storageMode);
});
syncLocViewButtons();
function renderLocChips(cardsMode) {
  const wrap = $('#locFilterChips');
  if (!wrap) return;
  wrap.hidden = !cardsMode;
  if (!cardsMode) return;
  const active = $('#locTypeFilter')?.value || '';
  const counts = {};
  data.storage.forEach(s => { counts[s.type] = (counts[s.type] || 0) + 1; });
  const unused = data.storage.filter(s => usageOf(s.id).length === 0).length;
  const chip = (val, label, n) => '<button type="button" class="loc-chip' + (active === val ? ' is-active' : '') + '" data-loc-type="' + val + '" aria-pressed="' + String(active === val) + '">' + escapeHtml(label) + ' <span class="loc-chip-n">' + n + '</span></button>';
  const chips = [chip('', t('loc.chipAll'), data.storage.length)];
  TYPES.forEach(type => { const n = counts[type] || 0; if (n) chips.push(chip(type, TYPE_LABEL[type] || type, n)); });
  if (unused) chips.push(chip('unused', t('loc.unusedChip'), unused));
  wrap.innerHTML = chips.join('');
}
document.addEventListener('click', (e) => {
  const chip = e.target.closest('#locFilterChips .loc-chip');
  if (!chip) return;
  const sel = $('#locTypeFilter');
  if (sel) { sel.value = chip.dataset.locType || ''; sel.dispatchEvent(new Event('change', { bubbles: true })); }
});
function locCardHtml(s) {
  const used = usageOf(s.id);
  const allNames = used.map(a => a.title + (a.archived ? ' ' + t('loc.archived') : ''));
  const preview = allNames.slice(0, 2).join(', ') + (used.length > 2 ? ', +' + (used.length - 2) + ' ' + t('loc.moreSuffix') : '');
  return '<article class="loc-card">' +
    '<div class="loc-card-top">' +
      '<span class="loc-card-icon" aria-hidden="true">' + (TYPE_ICON[s.type] || TYPE_ICON.other) + '</span>' +
      '<h3 class="loc-card-name">' + escapeHtml(s.name) + '</h3>' +
      '<span class="loc-card-menu-wrap">' +
        '<button type="button" class="loc-card-menu-btn" data-action="locmenu" aria-haspopup="menu" aria-expanded="false" aria-label="' + escapeHtml(t('card.menu')) + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>' +
        '<span class="loc-card-menu" role="menu" hidden>' +
          '<button type="button" role="menuitem" data-action="editstorage" data-id="' + escapeHtml(s.id) + '">' + t('act.edit') + '</button>' +
          '<button type="button" role="menuitem" class="danger" data-action="delstorage" data-id="' + escapeHtml(s.id) + '">' + t('action.hapus') + '</button>' +
        '</span>' +
      '</span>' +
    '</div>' +
    '<div class="loc-card-line">' + typeBadge(s.type) + '<span class="loc-card-path" title="' + escapeHtml(s.path) + '">' + (escapeHtml(s.path) || '-') + '</span>' + (s.domain ? '<span class="sub">' + escapeHtml(s.domain) + '</span>' : '') + '</div>' +
    '<div class="loc-card-count"><strong>' + used.length + '</strong> <span>' + escapeHtml(t('loc.assetsUnit')) + '</span></div>' +
    (used.length ? '<p class="loc-card-assets">' + escapeHtml(preview) + '</p>' : '<p class="loc-card-assets sub">' + escapeHtml(t('loc.unused')) + '</p>') +
    '<div class="loc-card-footer">' +
      (s.note ? '<span class="loc-card-note" title="' + escapeHtml(s.note) + '">' + escapeHtml(s.note) + '</span>' : '<span></span>') +
      '<button type="button" class="loc-card-link" data-action="viewassets" data-id="' + escapeHtml(s.id) + '">' + escapeHtml(t('loc.viewAssets')) + '</button>' +
    '</div>' +
  '</article>';
}
function usageOf(storageId) {
  return data.assets.filter(a => (a.copies || []).some(c => c.locationId === storageId));
}

function renderLocations() {
  const list = data.storage;
  $('#locTotal').textContent = list.length;
  $('#locCloud').textContent = list.filter(s => s.type === 'cloud').length;
  $('#locHdd').textContent = list.filter(s => s.type === 'hdd').length;
  $('#locSsd').textContent = list.filter(s => s.type === 'ssd').length;
  $('#locSdcard').textContent = list.filter(s => s.type === 'sdcard').length;
  $('#locNas').textContent = list.filter(s => s.type === 'nas').length;
  $('#locObject').textContent = list.filter(s => s.type === 'object').length;
  $('#locTape').textContent = list.filter(s => s.type === 'tape').length;
  $('#locOptical').textContent = list.filter(s => s.type === 'optical').length;
  ['locCloud','locHdd','locSsd','locSdcard','locNas','locObject','locTape','locOptical'].forEach(id => {
    const el = $(`#${id}`);
    if (el) el.parentElement.hidden = el.textContent.trim() === '0';
  });

  const q = ($('#locSearch')?.value || '').trim().toLowerCase();
  const type = $('#locTypeFilter')?.value || '';
  const filtered = list.filter(s => {
    if (type === 'unused') { if (usageOf(s.id).length > 0) return false; }
    else if (type && s.type !== type) return false;
    if (q) {
      const hay = [s.name, s.path, TYPE_LABEL[s.type], s.note, s.domain || ''].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const cardsMode = locViewMode === 'cards';
  const m = pageSlice('storage', filtered, cardsMode ? 12 : PAGE_SIZE);
  const rows = m.rows;
  pruneSelection('storage', data.storage.map(s => s.id));
  viewportIds.storage = m.rows.map(s => s.id);
  const locTableWrap = $('#locTableWrap');
  const locCardsView = $('#locCardsView');
  const locTypeSelect = $('#locTypeFilter');
  if (locTableWrap) locTableWrap.hidden = cardsMode;
  if (locTypeSelect) locTypeSelect.hidden = cardsMode;
  if (locCardsView) {
    locCardsView.hidden = !cardsMode;
    locCardsView.innerHTML = cardsMode ? rows.map(s => locCardHtml(s)).join('') : '';
  }
  renderLocChips(cardsMode);

  const tbody = $('#locRows');
  tbody.innerHTML = rows.map(s => {
    const used = usageOf(s.id);
    const allNames = used.map(a => a.title + (a.archived ? ' ' + t('loc.archived') : ''));
    const names = used.slice(0, 2).map((a, i) => allNames[i]).join(', ') + (used.length > 2 ? `, +${used.length - 2} ${t('loc.moreSuffix')}` : '');
    return `
    <tr${selection.storage.has(s.id) ? ' class="is-selected"' : ''}>
      ${selectCell('storage', s.id, s.name)}
      <td class="cell-name" data-label="${escapeHtml(t('aset.penyimpanan'))}">
        <div class="storage-cell">${typeIcon(s.type)}<span style="font-weight:500;">${escapeHtml(s.name)}</span></div>
        ${s.domain ? `<span class="sub">${escapeHtml(s.domain)}</span>` : ''}
        ${s.note ? `<span class="sub">${escapeHtml(s.note)}</span>` : ''}
      </td>
      <td data-label="${escapeHtml(t('loc.tipe'))}">${typeBadge(s.type)}</td>
      <td data-label="${escapeHtml(t('loc.path'))}"><span class="path-cell" title="${escapeHtml(s.path)}">${escapeHtml(s.path) || '-'}</span></td>
      <td data-label="${escapeHtml(t('loc.pakai'))}">
        ${used.length
          ? `<div style="min-width:0;"><span style="font-weight:500;">${tn('meta.aset', used.length)}</span><span class="sub" title="${escapeHtml(allNames.join(', '))}">${escapeHtml(names)}</span></div>`
          : '<span class="sub">' + t('loc.unused') + '</span>'}
      </td>
      <td class="n" data-label="${escapeHtml(t('aset.aksi'))}">
        <button class="action-btn" data-action="editstorage" data-id="${s.id}" type="button">${t('act.edit')}</button>
        <button class="action-btn danger" data-action="delstorage" data-id="${s.id}" type="button">${t('action.hapus')}</button>
      </td>
    </tr>
  `;
  }).join('');
  const empty = $('#emptyLocations');
  empty.hidden = rows.length > 0;
  empty.textContent = list.length === 0 ? t('empty.loc') : t('empty.tidakCocok');
  $('#locResultCount').textContent = tn('meta.loc', filtered.length);
  const usedCount = list.filter(s => usageOf(s.id).length > 0).length;
  $('#locMeta').textContent = `${tn('meta.loc', list.length)} · ${tn('meta.dipakai', usedCount)}`;
  renderPager('locPager', 'storage', m);
  updateSelectAll('storage');
  if (cardsMode) $('#locBulk').hidden = true;
  else renderBulk('locBulk', 'storage');
}

/* ---------- storage modal ---------- */
function openStorageModal(id = null) {
  editingStorageId = id;
  const s = id ? getStorage(id) : null;
  $('#storageModalTitle').textContent = id ? t('btn.smTitleEdit') : t('btn.smTitle');
  $('#smName').value = s?.name || '';
  $('#smType').value = s?.type || 'cloud';
  $('#smPath').value = s?.path || '';
  $('#smDomain').value = s?.domain || '';
  $('#smNote').value = s?.note || '';
  $('#storageModalBackdrop').hidden = false;
  activateModalTrap($('#storageModalBackdrop'));
  $('#smName').focus();
}
function closeStorageModal() {
  $('#storageModalBackdrop').hidden = true;
  deactivateModalTrap($('#storageModalBackdrop'));
  editingStorageId = null;
}
$('#addStorageBtn').addEventListener('click', () => openStorageModal());
$('#storageModalClose').addEventListener('click', closeStorageModal);
$('#storageModalCancel').addEventListener('click', closeStorageModal);
$('#storageModalBackdrop').addEventListener('click', (e) => { if (e.target.id === 'storageModalBackdrop') closeStorageModal(); });
$('#storageForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#smName').value.trim();
  const path = $('#smPath').value.trim();
  if (!name || !path) return;
  const payload = {
    name,
    type: TYPES.includes($('#smType').value) ? $('#smType').value : 'other',
    path,
    domain: $('#smDomain').value.trim(),
    note: $('#smNote').value.trim(),
    updatedAt: now(),
  };
  if (editingStorageId) {
    const s = getStorage(editingStorageId);
    if (s) Object.assign(s, payload);
  } else {
    data.storage.push({ id: sid(), ...payload, createdAt: now() });
  }
  save();
  closeStorageModal();
  refreshCurrent();
});

/* ---------- detail modal ---------- */
function openDetail(id) {
  detailId = id;
  const a = data.assets.find(x => x.id === id);
  if (!a) return;
  $('#detailTitle').textContent = a.title;
  $('#lRole').value = 'primary';
  const pathInput = $('#lPath');
  pathInput.value = '';
  pathInput.removeAttribute('aria-invalid');
  renderDetailBody(a);
  renderDetailAttach(a);
  $('#detailBackdrop').hidden = false;
  activateModalTrap($('#detailBackdrop'));
}
function closeDetail() {
  tagEditing = false;
  $('#detailBackdrop').hidden = true;
  deactivateModalTrap($('#detailBackdrop'));
  detailId = null;
}
function renderDetailBody(a) {
  tagEditing = false;
  const c = compliance(a);
  const st = copyStatus(c.n);
  const body = $('#detailBody');
  body.innerHTML = `
    <div class="detail-meta">
      <span class="pill ${st.cls}">${st.text}</span>
      <div class="tag-field">
        <span class="tag-label">Tag</span>
        <button type="button" class="tag-display" id="detailTagsDisplay" aria-label="Ubah tag aset">${tagDisplayHtml(a.tags)}</button>
        <div class="tag-box tag-box-detail" id="detailTagBox" hidden>
          <span class="tag-chips" id="detailTagChips"></span>
          <input class="tag-text" id="detailTags" type="text" autocomplete="off" list="tagSuggestions" aria-label="Tag">
        </div>
      </div>
    </div>
    ${a.notes ? `<p style="color:var(--muted);font-size:var(--fs-body);margin-bottom:12px;">${escapeHtml(a.notes)}</p>` : ''}
    <div>
      ${c.rows.length === 0 ? `<div class="empty">${t('aset.nosal')} Tambahkan dari daftar di bawah.</div>` : c.rows.map(({ storage: s, role, path, lastVerifiedAt, verifyStatus }) => `
        <div class="copy-row">
          <div class="copy-name">
            <div class="storage-cell">${typeIcon(s.type)}<span style="font-weight:500;">${escapeHtml(s.name)}</span></div>
            <button type="button" class="copy-path copy-path-btn" data-action="editpath" data-asset="${a.id}" data-loc="${s.id}" title="${t('m2.copyPathTitle')}">${escapeHtml(path) || '-'}</button>
            <div class="verify-row">${verifyStateHtml({ lastVerifiedAt, verifyStatus })}
              <button type="button" class="verify-btn" data-action="verify-ok" data-asset="${a.id}" data-loc="${s.id}">${t('verify.markOk')}</button>
              <button type="button" class="verify-btn" data-action="verify-fail" data-asset="${a.id}" data-loc="${s.id}">${t('verify.markFailed')}</button>
            </div>
          </div>
          ${typeBadge(s.type)}
          ${roleSelectHtml(role, `data-action="detailrole" data-asset="${a.id}" data-loc="${s.id}"`, 'Peran ' + s.name)}
          <button class="action-btn danger" data-action="detach" data-asset="${a.id}" data-loc="${s.id}" type="button">${t('action.hapus')}</button>
        </div>
      `).join('')}
    </div>
  `;
}
function renderDetailAttach(a) {
  const used = new Set((a.copies || []).map(c => c.locationId));
  const hasAny = data.storage.length > 0;
  const avail = fillStorageSelect($('#lLocation'), used);
  $('#lNoStorage').hidden = hasAny;
  const form = $('#attachForm');
  form.hidden = !hasAny;
  const btn = form.querySelector('button[type="submit"]');
  if (btn) btn.disabled = !avail;
}
$('#detailClose').addEventListener('click', closeDetail);
$('#detailEdit').addEventListener('click', () => {
  const id = detailId;
  if (!id) return;
  closeDetail();
  openAssetModal(id);
});
$('#detailBackdrop').addEventListener('click', (e) => { if (e.target.id === 'detailBackdrop') closeDetail(); });
$('#lGoStorage').addEventListener('click', closeDetail);
$('#attachForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!detailId) return;
  const a = data.assets.find(x => x.id === detailId);
  if (!a) return;
  const locIdv = $('#lLocation').value;
  if (!locIdv || !getStorage(locIdv)) return;
  if ((a.copies || []).some(c => c.locationId === locIdv)) return;
  const pathInput = $('#lPath');
  const path = pathInput.value.trim();
  if (!path) {
    pathInput.focus();
    pathInput.setAttribute('aria-invalid', 'true');
    return;
  }
  a.copies = a.copies || [];
  a.copies.push({ locationId: locIdv, role: ROLES.includes($('#lRole').value) ? $('#lRole').value : 'primary', path });
  a.updatedAt = now();
  save();
  $('#lRole').value = 'primary';
  pathInput.value = '';
  pathInput.removeAttribute('aria-invalid');
  renderDetailBody(a);
  renderDetailAttach(a);
  refreshCurrent();
});
$('#lPath').addEventListener('input', (e) => { e.target.removeAttribute('aria-invalid'); });

/* tag chip editor (shared): typing comma (then space) commits the word as a bordered chip.
   Used by the asset modal (#aTagsBox) and the detail modal (#detailTagBox). */
function tagBoxInput(box) { return box ? box.querySelector('.tag-text') : null; }
function tagBoxChips(box) { return box ? box.querySelector('.tag-chips') : null; }
function syncTagPlaceholder(box) {
  const input = tagBoxInput(box);
  const wrap = tagBoxChips(box);
  if (input && wrap) input.placeholder = wrap.children.length ? '' : 'foto, 2024, pribadi';
}
function addTagToBox(box, raw) {
  const tag = String(raw || '').trim();
  const wrap = tagBoxChips(box);
  if (!tag || !wrap) return false;
  if ([...wrap.children].some(c => c.dataset.tag === tag)) return false;
  const chip = document.createElement('span');
  chip.className = 'tag-chip';
  chip.dataset.tag = tag;
  const label = document.createElement('span');
  label.textContent = tag;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tag-chip-x';
  btn.setAttribute('aria-label', t('aset.hapusTag') + ' ' + tag);
  btn.textContent = '×';
  chip.append(label, btn);
  wrap.appendChild(chip);
  syncTagPlaceholder(box);
  return true;
}
function removeLastTagInBox(box) {
  const wrap = tagBoxChips(box);
  const last = wrap && wrap.lastElementChild;
  if (!last) return false;
  const input = tagBoxInput(box);
  if (input) input.value = last.dataset.tag || '';
  last.remove();
  syncTagPlaceholder(box);
  return true;
}
function setTagsInBox(box, tags) {
  const wrap = tagBoxChips(box);
  const input = tagBoxInput(box);
  if (!wrap || !input) return;
  wrap.replaceChildren();
  input.value = '';
  parseTags(tags).forEach(tag => addTagToBox(box, tag));
  syncTagPlaceholder(box);
}
function readTagsFromBox(box) {
  const wrap = tagBoxChips(box);
  const input = tagBoxInput(box);
  const committed = wrap ? [...wrap.children].map(c => c.dataset.tag) : [];
  return parseTags([...committed, input ? input.value : '']);
}
function assetTagBox() { return $('#aTagsBox'); }
function syncAssetTagPlaceholder() { syncTagPlaceholder(assetTagBox()); }
function addAssetTag(raw) { return addTagToBox(assetTagBox(), raw); }
function removeLastAssetTag() { return removeLastTagInBox(assetTagBox()); }
function setAssetTags(tags) { setTagsInBox(assetTagBox(), tags); }
function readAssetTags() { return readTagsFromBox(assetTagBox()); }
document.addEventListener('input', (e) => {
  const input = e.target;
  if (!input.classList || !input.classList.contains('tag-text')) return;
  const box = input.closest('.tag-box');
  if (!box) return;
  while (input.value.includes(',')) {
    const idx = input.value.indexOf(',');
    addTagToBox(box, input.value.slice(0, idx));
    input.value = input.value.slice(idx + 1).replace(/^\s+/, '');
  }
  if (!input.value.trim()) input.value = '';
  syncTagPlaceholder(box);
});
document.addEventListener('keydown', (e) => {
  const input = e.target;
  if (!input.classList || !input.classList.contains('tag-text')) return;
  const box = input.closest('.tag-box');
  if (!box) return;
  if (e.key === ',') {
    e.preventDefault();
    addTagToBox(box, input.value);
    input.value = '';
    syncTagPlaceholder(box);
  } else if (e.key === 'Backspace' && !input.value) {
    if (removeLastTagInBox(box)) e.preventDefault();
  }
});
document.addEventListener('click', (e) => {
  const xBtn = e.target.closest ? e.target.closest('.tag-chip-x') : null;
  if (xBtn) {
    const chip = xBtn.closest('.tag-chip');
    const box = xBtn.closest('.tag-box');
    if (chip) chip.remove();
    if (box) {
      syncTagPlaceholder(box);
      const inp = tagBoxInput(box);
      if (inp) inp.focus();
    }
    return;
  }
  const box = e.target.closest ? e.target.closest('.tag-box') : null;
  if (box) {
    const inp = tagBoxInput(box);
    if (inp && document.activeElement !== inp) inp.focus();
  }
});

/* detail tag editor: chips stay idle until clicked, then edit with the shared chip box; save on Enter or leaving */
function startTagEdit() {
  if (!detailId || tagEditing) return;
  const box = $('#detailTagBox');
  const display = $('#detailTagsDisplay');
  const a = data.assets.find(x => x.id === detailId);
  if (!box || !display || !a) return;
  tagEditing = true;
  setTagsInBox(box, a.tags || []);
  display.hidden = true;
  box.hidden = false;
  const input = tagBoxInput(box);
  if (input) input.focus();
}
function finishTagEdit(commit, refocus) {
  if (!tagEditing) return;
  tagEditing = false;
  const box = $('#detailTagBox');
  const input = tagBoxInput(box);
  const display = $('#detailTagsDisplay');
  const a = detailId ? data.assets.find(x => x.id === detailId) : null;
  if (input && document.activeElement === input) input.blur();
  if (display && a) {
    let changed = false;
    if (commit && box) {
      const next = readTagsFromBox(box);
      const prev = a.tags || [];
      changed = next.length !== prev.length || next.some((t, i) => t !== prev[i]);
      if (changed) {
        a.tags = next;
        a.updatedAt = now();
        save();
      }
    }
    display.innerHTML = tagDisplayHtml(a.tags);
    if (changed) refreshCurrent();
  }
  if (box) box.hidden = true;
  if (display) {
    display.hidden = false;
    if (refocus) display.focus();
  }
}
document.addEventListener('click', (e) => {
  if (!detailId || tagEditing) return;
  const field = e.target && e.target.closest ? e.target.closest('.tag-field') : null;
  if (!field || e.target.id === 'detailTags') return;
  startTagEdit();
});
document.addEventListener('focusout', (e) => {
  if (!e.target || e.target.id !== 'detailTags' || !tagEditing) return;
  const box = $('#detailTagBox');
  if (box && e.relatedTarget && box.contains(e.relatedTarget)) return;
  finishTagEdit(true, false);
});
document.addEventListener('keydown', (e) => {
  if (!e.target || e.target.id !== 'detailTags' || !tagEditing) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    e.stopImmediatePropagation();
    finishTagEdit(true, false);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    finishTagEdit(false, true);
  }
});

/* ---------- modal focus trap: inert behind, trap Tab inside, restore focus on close ---------- */
let modalTrap = null;
function modalFocusable(panel) {
  return [...panel.querySelectorAll('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
    .filter(el => el.getClientRects().length > 0);
}
function trapTabHandler(e) {
  if (e.key !== 'Tab' || !modalTrap) return;
  const panel = modalTrap.backdrop.querySelector('.modal');
  const items = panel ? modalFocusable(panel) : [];
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
function activateModalTrap(backdrop) {
  if (!backdrop || (modalTrap && modalTrap.backdrop === backdrop)) return;
  const prev = document.activeElement;
  modalTrap = { backdrop, prevFocus: prev && !backdrop.contains(prev) ? prev : null };
  $$('.app, .modal-backdrop').forEach(el => { if (el !== backdrop) el.inert = true; });
  backdrop.addEventListener('keydown', trapTabHandler);
}
function deactivateModalTrap(backdrop) {
  if (!modalTrap || modalTrap.backdrop !== backdrop) return;
  backdrop.removeEventListener('keydown', trapTabHandler);
  $$('.app, .modal-backdrop').forEach(el => { el.inert = false; });
  const prev = modalTrap.prevFocus;
  modalTrap = null;
  if (prev && prev.isConnected && typeof prev.focus === 'function') prev.focus();
}

/* ---------- asset modal ---------- */
function openAssetModal(id = null) {
  editingId = id;
  const a = id ? data.assets.find(x => x.id === id) : null;
  $('#assetModalTitle').textContent = id ? t('btn.ubahaset') : t('btn.addAsset');
  $('#aTitle').value = a?.title || '';
  setAssetTags(a?.tags || []);
  $('#aNotes').value = a?.notes || '';
  $('#assetModalBackdrop').hidden = false;
  activateModalTrap($('#assetModalBackdrop'));
  $('#aTitle').focus();
}
function closeAssetModal() {
  $('#assetModalBackdrop').hidden = true;
  deactivateModalTrap($('#assetModalBackdrop'));
  editingId = null;
}
$('#addBtn').addEventListener('click', () => openAssetModal());
$('#assetModalCancel').addEventListener('click', closeAssetModal);
$('#assetModalBackdrop').addEventListener('click', (e) => { if (e.target.id === 'assetModalBackdrop') closeAssetModal(); });
$('#assetForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('#aTitle').value.trim();
  if (!title) return;
  const tags = readAssetTags();
  const notes = $('#aNotes').value.trim();
  if (editingId) {
    const a = data.assets.find(x => x.id === editingId);
    if (!a) return;
    a.title = title;
    a.tags = tags;
    a.notes = notes;
    a.updatedAt = now();
  } else {
    data.assets.unshift({ id: uid(), title, tags, notes, archived: false, createdAt: now(), updatedAt: now(), copies: [] });
  }
  save();
  closeAssetModal();
  refreshCurrent();
});

/* ---------- inline path editing (asset copy specific path) ---------- */
function findCopy(assetId, locId) {
  const a = data.assets.find(x => x.id === assetId);
  if (!a) return null;
  const copy = (a.copies || []).find(c => c.locationId === locId);
  return copy ? { asset: a, copy } : null;
}
function commitPathEdit(assetId, locId, value) {
  const found = findCopy(assetId, locId);
  if (!found) return false;
  const path = value.trim();
  if (!path || path === found.copy.path) return false;
  found.copy.path = path;
  found.asset.updatedAt = now();
  save();
  return true;
}
function rerenderAfterPathEdit() {
  if (detailId) {
    const a = data.assets.find(x => x.id === detailId);
    if (a) { renderDetailBody(a); renderDetailAttach(a); }
  }
  refreshCurrent();
}
function startPathEdit(btn) {
  const assetId = btn.dataset.asset || detailId;
  const locId = btn.dataset.loc;
  const found = findCopy(assetId, locId);
  if (!found || document.querySelector('.path-input')) return;
  const s = getStorage(locId);
  const input = document.createElement('input');
  input.className = 'input path-input';
  input.type = 'text';
  input.value = found.copy.path || '';
  input.setAttribute('aria-label', 'Ubah path spesifik ' + (s ? s.name : ''));
  input.autocomplete = 'off';
  btn.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = (commit, refocus) => {
    if (done) return;
    done = true;
    const changed = commit && commitPathEdit(assetId, locId, input.value);
    if (changed) {
      rerenderAfterPathEdit();
    } else if (input.isConnected) {
      input.replaceWith(btn);
      if (refocus) btn.focus();
    }
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      finish(true, false);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      finish(false, true);
    }
  });
  input.addEventListener('blur', () => finish(true, false));
}

/* ---------- table and modal actions ---------- */
document.addEventListener('click', (e) => {
  if (!e.target.closest('.asset-card-menu-wrap, .loc-card-menu-wrap')) closeCardMenus();
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === 'cardmenu' || action === 'locmenu') { toggleCardMenu(btn); return; }
  const cardMenu = btn.closest('.asset-card-menu, .loc-card-menu');
  if (cardMenu) { cardMenu.hidden = true; const tb = cardMenu.parentElement.querySelector('[data-action="cardmenu"], [data-action="locmenu"]'); if (tb) tb.setAttribute('aria-expanded', 'false'); }
  if (action.startsWith('bulk-')) { handleBulk(action, btn.dataset.view); return; }
  if (action === 'manage-tags') {
    closeCardMenus();
    openTagManager();
    return;
  }
  if (action === 'filter-storage') {
    const sel = $('#storageFilter');
    if (sel && [...sel.options].some(o => o.value === btn.dataset.storage)) {
      sel.value = btn.dataset.storage;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  if (action === 'filter-tag') {
    const sel = $('#tagFilter');
    if (sel && [...sel.options].some(o => o.value === btn.dataset.tag)) {
      sel.value = btn.dataset.tag;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  if (action === 'editpath') {
    startPathEdit(btn);
  }
  if (action === 'detail') {
    openDetail(btn.dataset.id);
  }
  if (action === 'archive') {
    const a = data.assets.find(x => x.id === btn.dataset.id);
    if (a) { a.archived = true; a.updatedAt = now(); save(); refreshCurrent(); }
  }
  if (action === 'restore') {
    restoreTrashEntry({ kind: btn.dataset.kind, id: btn.dataset.id });
  }
  if (action === 'unarchive') {
    const a = data.assets.find(x => x.id === btn.dataset.id);
    if (a) { a.archived = false; a.updatedAt = now(); save(); refreshCurrent(); }
  }
  if (action === 'page') {
    const view = btn.dataset.view;
    const p = Number(btn.dataset.page);
    if (pageState[view] !== undefined && p >= 1) {
      pageState[view] = p;
      refreshCurrent();
    }
  }
  if (action === 'backup-filter') {
    const k = btn.dataset.k;
    backupFilter = backupFilter === k ? null : k;
    pageState.backup = 1;
    renderBackup();
  }
  if (action === 'delete') {
    const a = data.assets.find(x => x.id === btn.dataset.id);
    if (a && confirm(`Hapus aset "${a.title}"? Item akan masuk tempat sampah.`)) {
      data.assets = data.assets.filter(x => x.id !== a.id);
      data.trash.push({ kind: 'asset', id: a.id, trashedAt: now(), name: a.title, payload: a });
      save();
      refreshCurrent();
    }
  }
  if (action === 'permanent') {
    const entry = data.trash.find(x => x.id === btn.dataset.id && (!btn.dataset.kind || x.kind === btn.dataset.kind));
    if (!entry) return;
    if (!confirm('Hapus permanen item ini? Tindakan ini tidak dapat dibatalkan.')) return;
    data.trash = data.trash.filter(x => !(x.id === btn.dataset.id && (!btn.dataset.kind || x.kind === btn.dataset.kind)));
    save();
    refreshCurrent();
  }
  if (action === 'viewassets') {
    pendingStorageFilter = btn.dataset.id;
    pageState.bookmarks = 1;
    location.hash = '#/bookmarks';
  }
  if (action === 'editstorage') {
    openStorageModal(btn.dataset.id);
  }
  if (action === 'delstorage') {
    const s = getStorage(btn.dataset.id);
    if (!s) return;
    const used = usageOf(s.id);
    const msg = used.length
      ? `Hapus lokasi "${s.name}"? Lokasi akan dilepas dari ${used.length} aset dan masuk tempat sampah.`
      : `Hapus lokasi "${s.name}"? Item akan masuk tempat sampah.`;
    if (!confirm(msg)) return;
    data.trash.push({ kind: 'storage', id: s.id, trashedAt: now(), name: s.name, payload: s });
    data.storage = data.storage.filter(x => x.id !== s.id);
    data.assets.forEach(a => {
      if ((a.copies || []).some(c => c.locationId === s.id)) {
        a.copies = a.copies.filter(c => c.locationId !== s.id);
        a.updatedAt = now();
      }
    });
    save();
    if (detailId) {
      const a = data.assets.find(x => x.id === detailId);
      if (a) { renderDetailBody(a); renderDetailAttach(a); }
    }
    refreshCurrent();
  }
  if (action === 'verify-ok' || action === 'verify-fail') {
    const assetId = btn.dataset.asset || detailId;
    const a = data.assets.find(x => x.id === assetId);
    if (!a) return;
    const copy = (a.copies || []).find(c => c.locationId === btn.dataset.loc);
    if (!copy) return;
    copy.verifyStatus = action === 'verify-ok' ? 'ok' : 'failed';
    copy.lastVerifiedAt = now();
    a.updatedAt = now();
    save();
    if (detailId === assetId) { renderDetailBody(a); renderDetailAttach(a); }
    refreshCurrent();
  }
  if (action === 'detach') {
    const assetId = btn.dataset.asset || detailId;
    const a = data.assets.find(x => x.id === assetId);
    if (!a) return;
    a.copies = (a.copies || []).filter(c => c.locationId !== btn.dataset.loc);
    a.updatedAt = now();
    save();
    if (detailId === assetId) { renderDetailBody(a); renderDetailAttach(a); }
    refreshCurrent();
  }
});

document.addEventListener('change', (e) => {
  const sel = e.target.closest('[data-action="detailrole"]');
  if (!sel) return;
  const assetId = sel.dataset.asset || detailId;
  const a = data.assets.find(x => x.id === assetId);
  if (!a) return;
  const copy = (a.copies || []).find(c => c.locationId === sel.dataset.loc);
  if (!copy) return;
  copy.role = ROLES.includes(sel.value) ? sel.value : 'primary';
  a.updatedAt = now();
  save();
  renderDetailBody(a);
  refreshCurrent();
});

/* Gmail-style selection */
let lastClickedId = null;
let shiftKeyPressed = false;

document.addEventListener('change', (e) => {
  const all = e.target.closest('input[data-selectall]');
  if (all) {
    const view = all.dataset.selectall;
    const ids = viewportIds[view] || [];
    if (all.checked) ids.forEach(id => selection[view].add(id));
    else ids.forEach(id => selection[view].delete(id));
    refreshCurrent();
    return;
  }
  const cell = e.target.closest('input[data-select]');
  if (!cell) return;
  const view = cell.dataset.select;
  const id = cell.dataset.id;

  // Shift+click: select all items between lastClickedId and current id
  if (shiftKeyPressed && lastClickedId) {
    const allIds = viewportIds[view] || [];
    const startIdx = allIds.indexOf(lastClickedId);
    const endIdx = allIds.indexOf(id);
    if (startIdx >= 0 && endIdx >= 0) {
      const minIdx = Math.min(startIdx, endIdx);
      const maxIdx = Math.max(startIdx, endIdx);
      allIds.slice(minIdx, maxIdx + 1).forEach(id => {
        if (!selection[view].has(id)) selection[view].add(id);
      });
    }
    shiftKeyPressed = false;
    lastClickedId = null;
    refreshCurrent();
    return;
  }

  // Track last clicked item for potential shift+click
  lastClickedId = id;
  shiftKeyPressed = e.shiftKey;

  if (cell.checked) selection[view].add(id);
  else selection[view].delete(id);
  refreshCurrent();
});

document.addEventListener('click', (e) => {
  const cell = e.target.closest('input[data-select]');
  if (!cell) return;
  const view = cell.dataset.select;
  const id = cell.dataset.id;

  if (shiftKeyPressed && lastClickedId) {
    // Shift+click: select all items between lastClickedId and current id
    const allIds = viewportIds[view] || [];
    const startIdx = allIds.indexOf(lastClickedId);
    const endIdx = allIds.indexOf(id);
    if (startIdx >= 0 && endIdx >= 0) {
      const minIdx = Math.min(startIdx, endIdx);
      const maxIdx = Math.max(startIdx, endIdx);
      allIds.slice(minIdx, maxIdx + 1).forEach(id => {
        if (!selection[view].has(id)) selection[view].add(id);
      });
    }
    shiftKeyPressed = false;
    lastClickedId = null;
    refreshCurrent();
    return;
  }

  lastClickedId = id;
  shiftKeyPressed = e.shiftKey;
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#paletteBackdrop').hidden) closePalette();
  else if (!$('#storageModalBackdrop').hidden) closeStorageModal();
  else if (!$('#tagModalBackdrop').hidden) closeTagManager();
  else if (!$('#detailBackdrop').hidden) closeDetail();
  else if (!$('#assetModalBackdrop').hidden) closeAssetModal();
});

/* ---------- filters ---------- */
['searchInput', 'tagFilter', 'storageFilter', 'copyFilter'].forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  const run = () => { pageState.bookmarks = 1; selection.bookmarks.clear(); renderAssets(); };
  el.addEventListener('input', run);
  el.addEventListener('change', run);
});
['locSearch', 'locTypeFilter'].forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  const run = () => { pageState.storage = 1; selection.storage.clear(); renderLocations(); };
  el.addEventListener('input', run);
  el.addEventListener('change', run);
});

/* ---------- backup 3-2-1 view ---------- */
let backupFilter = null; // '0' | '1' | '2' | null
function groupPush(map, key, val) {
  const arr = map.get(key);
  if (arr) arr.push(val); else map.set(key, [val]);
}
let integrityTab = 'all';
let integrityLimit = 5;
function renderIntegrity() {
  const card = $('#integrityCard'), list = $('#integrityList'), tabs = $('#integrityTabs'), moreWrap = $('#integrityMoreWrap');
  if (!card || !list) return;
  const assetBtn = (a) => '<button class="card-link" data-action="detail" data-id="' + escapeHtml(a.id) + '" type="button">' + escapeHtml(a.title) + '</button>';
  const titleRows = [], pathRows = [], storageRows = [], noPathRows = [];
  const byTitle = new Map();
  for (const a of data.assets) {
    const k = String(a.title || '').trim().toLowerCase();
    if (k) groupPush(byTitle, k, a);
  }
  byTitle.forEach(group => {
    if (group.length > 1) titleRows.push({ label: t('integrity.dupTitle'), html: group.map(assetBtn).join('') });
  });
  const byPath = new Map();
  for (const a of data.assets) {
    for (const c of (a.copies || [])) {
      const np = normPathKey(c.path);
      if (!np || !c.locationId) continue;
      const entry = byPath.get(c.locationId + '|' + np) || { np, assets: [] };
      if (!entry.assets.includes(a)) entry.assets.push(a);
      byPath.set(c.locationId + '|' + np, entry);
    }
  }
  byPath.forEach(entry => {
    if (entry.assets.length > 1) pathRows.push({ label: t('integrity.samePath'), html: '<span class="path-cell">' + escapeHtml(entry.np) + '</span>' + entry.assets.map(assetBtn).join('') });
  });
  for (const a of data.assets) {
    for (const c of (a.copies || [])) {
      if (!c.locationId || String(c.path || '').trim()) continue;
      const s = getStorage(c.locationId);
      if (!s) continue;
      noPathRows.push({ label: t('integrity.copyNoPath'), html: assetBtn(a) + ' <span>' + escapeHtml(s.name) + '</span>' });
    }
  }
  const byGen = new Map();
  for (const s of data.storage) {
    const np = normPathKey(s.path);
    if (np) groupPush(byGen, np, s);
  }
  byGen.forEach(group => {
    if (group.length > 1) storageRows.push({ label: t('integrity.dupStorage'), html: group.map(s => '<a class="card-link" href="#/storage">' + escapeHtml(s.name) + '</a>').join('') });
  });
  const cats = [
    { key: 'title', label: t('integrity.dupTitle'), rows: titleRows },
    { key: 'path', label: t('integrity.samePath'), rows: pathRows },
    { key: 'storage', label: t('integrity.dupStorage'), rows: storageRows },
    { key: 'nopath', label: t('integrity.copyNoPath'), rows: noPathRows },
  ];
  const total = cats.reduce((sum, c) => sum + c.rows.length, 0);
  card.hidden = total === 0;
  if (!total) { list.innerHTML = ''; if (tabs) tabs.innerHTML = ''; if (moreWrap) moreWrap.hidden = true; return; }
  if (integrityTab !== 'all' && !cats.some(c => c.key === integrityTab && c.rows.length)) integrityTab = 'all';
  const tabBtn = (key, label, count) => '<button type="button" role="tab" class="integrity-tab" data-integrity-tab="' + key + '" aria-selected="' + (integrityTab === key) + '">' + escapeHtml(label) + ' <span class="integrity-count">' + count + '</span></button>';
  if (tabs) tabs.innerHTML = tabBtn('all', t('integrity.tabAll'), total) + cats.filter(c => c.rows.length).map(c => tabBtn(c.key, c.label, c.rows.length)).join('');
  const visible = integrityTab === 'all' ? cats.flatMap(c => c.rows) : cats.find(c => c.key === integrityTab).rows;
  list.innerHTML = visible.slice(0, integrityLimit).map(r => '<div class="integrity-row"><span class="pill warn">' + escapeHtml(r.label) + '</span>' + r.html + '</div>').join('');
  if (moreWrap) moreWrap.hidden = visible.length <= integrityLimit;
  const meta = $('#integrityMeta');
  if (meta) meta.textContent = tn('meta.item', total);
}
const integrityTabsEl = $('#integrityTabs');
if (integrityTabsEl) integrityTabsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-integrity-tab]');
  if (!btn) return;
  integrityTab = btn.dataset.integrityTab;
  integrityLimit = 5;
  renderIntegrity();
});
const integrityMoreEl = $('#integrityShowMore');
if (integrityMoreEl) integrityMoreEl.addEventListener('click', () => {
  integrityLimit += 10;
  renderIntegrity();
});
function verifyOverviewRows() {
  const rows = [];
  for (const a of data.assets) {
    if (a.archived) continue;
    for (const r of assetCopies(a)) {
      if (!r.path) continue;
      if (copyVerifyState(r) === 'ok') continue;
      rows.push({ asset: a, copy: r });
    }
  }
  return rows;
}
function renderVerifyOverview() {
  const card = $('#verifyCard'), list = $('#verifyList'), meta = $('#verifyMeta');
  if (!card || !list) return;
  const rows = verifyOverviewRows();
  card.hidden = rows.length === 0;
  if (meta) meta.textContent = rows.length ? t('verify.attention').replace('{n}', String(rows.length)) : '';
  list.innerHTML = rows.slice(0, 12).map(({ asset, copy }) => `
    <div class="verify-overview-row">
      <button type="button" class="card-link" data-action="detail" data-id="${asset.id}">${escapeHtml(asset.title)}</button>
      <span class="storage-cell">${typeIcon(copy.storage.type)}<span>${escapeHtml(copy.storage.name)}</span></span>
      ${verifyStateHtml(copy)}
      <span class="tag-manager-actions">
        <button type="button" class="btn btn-sm" data-action="verify-ok" data-asset="${asset.id}" data-loc="${copy.locationId}">${t('verify.markOk')}</button>
        <button type="button" class="btn btn-sm" data-action="verify-fail" data-asset="${asset.id}" data-loc="${copy.locationId}">${t('verify.markFailed')}</button>
      </span>
    </div>`).join('');
}
function renderBackup() {
  renderVerifyOverview();
  const incompleteAll = data.assets.filter(a => !a.archived && !compliance(a).ok);
  const list = $('#backupList');
  const summary = $('#backupSummary');
  if (!summary) return;
  renderIntegrity();
  if (incompleteAll.length === 0) {
    list.innerHTML = '';
    $('#emptyBackup').hidden = false;
    const attn0 = verifyAttentionCount();
    summary.hidden = attn0 === 0;
    summary.innerHTML = attn0 ? `<span class="sum-total">${escapeHtml(t('verify.attention').replace('{n}', String(attn0)))}</span>` : '';
    renderPager('backupPager', 'backup', { page: 1, pages: 1, total: 0, start: 0 });
    return;
  }
  $('#emptyBackup').hidden = true;

  // summary counts
  const noCopies = incompleteAll.filter(a => compliance(a).n === 0).length;
  const partial2 = incompleteAll.filter(a => compliance(a).n === 2).length;
  const rest = incompleteAll.filter(a => compliance(a).n === 1).length;
  const items = [
    { k: '0', n: noCopies, l: 'tanpa salinan' },
    { k: '1', n: rest, l: '1 salinan' },
    { k: '2', n: partial2, l: '2 salinan' },
  ];
  summary.hidden = false;
  const attn = verifyAttentionCount();
  summary.innerHTML = items.map(it => `
    <button type="button" class="backup-summary-item" data-action="backup-filter" data-k="${it.k}" aria-pressed="${backupFilter === it.k}" ${it.n === 0 ? 'disabled' : ''}>
      <span class="sum-n">${it.n}</span><span class="sum-l">${t('sum.' + it.k)}</span>
    </button>
  `).join('') + `<span class="sum-total">${incompleteAll.length} ${t('sum.total')}</span>` + (attn ? `<span class="sum-total">${escapeHtml(t('verify.attention').replace('{n}', String(attn)))}</span>` : '');

  let incomplete = incompleteAll;
  if (backupFilter !== null) {
    incomplete = incompleteAll.filter(a => String(compliance(a).n) === backupFilter);
  }
  if (incomplete.length === 0) {
    list.innerHTML = `<p class="sub" style="padding:16px;">${t('empty.backupNone')}</p>`;
    renderPager('backupPager', 'backup', { page: 1, pages: 1, total: 0, start: 0 });
    return;
  }

  const m = pageSlice('backup', incomplete);
  list.innerHTML = m.rows.map(a => {
    const c = compliance(a);
    const st = copyStatus(c.n);
    return `
      <div class="backup-asset">
        <header>
          <h3>${escapeHtml(a.title)}</h3>
          <span class="pill ${st.cls}">${st.text}</span>
        </header>
        <div class="checks">
          <div class="check ${c.n >= 3 ? 'ok' : ''}"><span class="dot"></span> ${c.n}/3 ${t('aset.salinanUnit')}</div>
          <div class="check ${c.media >= 2 ? 'ok' : ''}"><span class="dot"></span> ${c.media} ${t('sum.media')}</div>
          <div class="check ${c.hasOffsite ? 'ok' : ''}"><span class="dot"></span> ${c.hasOffsite ? t('sum.offsiteYes') : t('sum.offsiteNo')}</div>
          <div class="check ${c.domainConflict ? '' : 'ok'}"><span class="dot"></span> ${c.domainConflict ? t('badge.sameDomain') : t('sum.domainOk')}</div>
        </div>
        <div style="margin-top:10px;">
          ${c.rows.length === 0 ? `<p class="sub">${t('aset.nosal')}</p>` : c.rows.map(({ storage: s, role, path }) => `
            <div class="copy-row">
              <div class="copy-name">
                <div class="storage-cell">${typeIcon(s.type)}<span style="font-weight:500;">${escapeHtml(s.name)}</span></div>
                <button type="button" class="copy-path copy-path-btn" data-action="editpath" data-asset="${a.id}" data-loc="${s.id}" title="${t('m2.copyPathTitle')}">${escapeHtml(path) || '-'}</button>
              </div>
              ${typeBadge(s.type)}
              <span class="role-pill ${role === 'primary' ? 'primary' : role === 'offsite' ? 'offsite' : ''}">${escapeHtml(ROLE_LABEL[role] || role)}</span>
            </div>
          `).join('')}
        </div>
        <div style="margin-top:10px;">
          <button class="card-link" data-action="detail" data-id="${a.id}" type="button">${t('card.link')}</button>
        </div>
      </div>
    `;
  }).join('');
  renderPager('backupPager', 'backup', m);
}

/* ---------- export/import/clear ---------- */
const SNAPSHOT_KEY = 'vault.preImportSnapshot';
function saveSnapshot() {
  try { localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ at: now(), data })); } catch (e) {}
  syncSnapshotRow();
}
function readSnapshot() {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
function syncSnapshotRow() {
  const btn = $('#restoreSnapshotBtn');
  const row = $('#snapshotRow');
  const help = $('#snapshotHelp');
  if (!btn || !row) return;
  const snap = readSnapshot();
  row.hidden = !snap;
  btn.hidden = !snap;
  if (help) {
    let txt = t('settings.snapshotHelp');
    if (snap && snap.at) txt += ' (' + new Date(snap.at).toLocaleString(lang === 'id' ? 'id-ID' : lang === 'zh' ? 'zh-CN' : 'en-US') + ')';
    help.textContent = txt;
  }
}
let exportReminderDismissed = false;
function exportDueDays() {
  try {
    const raw = localStorage.getItem('vault.lastExport');
    if (!raw) return -1;
    return Math.floor((Date.now() - new Date(raw).getTime()) / 86400000);
  } catch (e) { return -1; }
}
function syncExportReminder() {
  const el = $('#exportReminder');
  const txt = $('#exportReminderText');
  if (!el || !txt) return;
  const days = exportDueDays();
  const due = days < 0 || days >= 30;
  el.hidden = exportReminderDismissed || !due;
  if (due && !el.hidden) txt.textContent = days < 0 ? t('settings.exportReminderNever') : t('settings.exportReminderOld').replace('{days}', String(days));
}
let pendingImportData = null;
let importMode = 'replace';
function doExport() {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'vault-backup.json'; a.click();
  URL.revokeObjectURL(url);
  try { localStorage.setItem('vault.lastExport', new Date().toISOString()); } catch (e) {}
  updateLastExportInfo();
  showToast(t('settings.exportToast'));
}
function csvCell(value) {
  const s = String(value == null ? '' : value);
  return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function doExportCsv() {
  const headers = [t('csv.asset'), t('csv.tags'), t('csv.notes'), t('csv.storage'), t('csv.type'), t('csv.role'), t('csv.path'), t('csv.verified'), t('csv.verifyStatus'), t('csv.archived')];
  const rows = [headers];
  const fmtDate = (raw) => raw ? new Date(raw).toLocaleDateString(lang === 'id' ? 'id-ID' : lang === 'zh' ? 'zh-CN' : 'en-US') : '';
  for (const a of data.assets) {
    const base = [a.title, (a.tags || []).join(', '), a.notes || ''];
    const copies = assetCopies(a);
    if (!copies.length) {
      rows.push([...base, '', '', '', '', '', '', a.archived ? 'yes' : 'no']);
      continue;
    }
    for (const c of copies) {
      rows.push([...base, c.storage.name, TYPE_LABEL[c.storage.type] || c.storage.type, ROLE_LABEL[c.role] || c.role, c.path, fmtDate(c.lastVerifiedAt), c.verifyStatus || '', a.archived ? 'yes' : 'no']);
    }
  }
  const csv = '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'vault-assets.csv'; a.click();
  URL.revokeObjectURL(url);
  showToast(t('settings.exportCsvToast'));
}
function parseImport(parsed) {
  if (Array.isArray(parsed)) return migrateV2(parsed);
  if (parsed && typeof parsed === 'object' && Array.isArray(parsed.storage) && Array.isArray(parsed.assets)) {
    if (parsed.version === 3) return migrateV3(parsed);
    return normalizeState(parsed);
  }
  throw new Error('format');
}
$('#exportBtn2').addEventListener('click', doExport);
$('#exportCsvBtn2').addEventListener('click', doExportCsv);
$('#exportReminderBtn').addEventListener('click', doExport);
$('#exportReminderDismiss').addEventListener('click', () => { exportReminderDismissed = true; syncExportReminder(); });
$('#restoreSnapshotBtn').addEventListener('click', () => {
  const snap = readSnapshot();
  if (!snap || !snap.data) return;
  if (!confirm(t('settings.restoreSnapshotConfirm'))) return;
  data = normalizeState(snap.data);
  save();
  try { localStorage.removeItem(SNAPSHOT_KEY); } catch (e) {}
  syncSnapshotRow();
  refreshCurrent();
  updateLastExportInfo();
  showToast(t('settings.snapshotRestored'));
});
$('#importBtn2').addEventListener('click', () => $('#importFile').click());
$('#importFile').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = parseImport(JSON.parse(reader.result));
      pendingImportData = parsed;
      importMode = 'replace';
      const n = (parsed.assets ? parsed.assets.length : 0);
      const m = (parsed.storage ? parsed.storage.length : 0);
      $('#importConfirmPreview').textContent = t('settings.importPreview').replace('{n}', String(n)).replace('{m}', String(m)) + ' ' + t('settings.importSnapshotNote');
      const rb = $('#importConfirmReplaceBtn'), mb = $('#importConfirmMergeBtn');
      if (rb) rb.setAttribute('aria-pressed', 'true');
      if (mb) mb.setAttribute('aria-pressed', 'false');
      $('#importConfirmBackdrop').hidden = false;
      activateModalTrap($('#importConfirmBackdrop'));
    } catch (err) {
      showToast(t('settings.importInvalid'), 'error');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});
$('#clearBtn').addEventListener('click', () => {
  $('#deleteConfirmBackdrop').hidden = false;
  activateModalTrap($('#deleteConfirmBackdrop'));
  const di = $('#deleteConfirmInput');
  if (di) { di.value = ''; di.focus(); }
  const dd = $('#deleteConfirmDoBtn');
  if (dd) dd.disabled = true;
});
$('#deleteConfirmInput').addEventListener('input', (e) => {
  const dd = $('#deleteConfirmDoBtn');
  if (dd) dd.disabled = (e.target.value.trim() !== 'DELETE');
});
$('#deleteConfirmInput').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const dd = $('#deleteConfirmDoBtn');
  if (dd && !dd.disabled) dd.click();
});
$('#deleteConfirmDoBtn').addEventListener('click', () => {
  saveSnapshot();
  data = emptyState();
  save();
  refreshCurrent();
  updateLastExportInfo();
  $('#deleteConfirmBackdrop').hidden = true;
  deactivateModalTrap($('#deleteConfirmBackdrop'));
  showToast(t('settings.deleteToast'));
});
$('#importConfirmReplaceBtn').addEventListener('click', (e) => { importMode = 'replace'; e.currentTarget.setAttribute('aria-pressed', 'true'); const mb = $('#importConfirmMergeBtn'); if (mb) mb.setAttribute('aria-pressed', 'false'); });
$('#importConfirmMergeBtn').addEventListener('click', (e) => { importMode = 'merge'; e.currentTarget.setAttribute('aria-pressed', 'true'); const rb = $('#importConfirmReplaceBtn'); if (rb) rb.setAttribute('aria-pressed', 'false'); });
$('#importConfirmDoBtn').addEventListener('click', () => {
  if (!pendingImportData) return;
  saveSnapshot();
  if (importMode === 'merge') data = mergeData(data, pendingImportData);
  else data = pendingImportData;
  save();
  refreshCurrent();
  updateLastExportInfo();
  $('#importConfirmBackdrop').hidden = true;
  deactivateModalTrap($('#importConfirmBackdrop'));
  showToast(t('settings.importToast'));
});
$('#importConfirmCancelBtn').addEventListener('click', () => { $('#importConfirmBackdrop').hidden = true; deactivateModalTrap($('#importConfirmBackdrop')); });
$('#importConfirmClose').addEventListener('click', () => { $('#importConfirmBackdrop').hidden = true; deactivateModalTrap($('#importConfirmBackdrop')); });
$('#deleteConfirmCancelBtn').addEventListener('click', () => { $('#deleteConfirmBackdrop').hidden = true; deactivateModalTrap($('#deleteConfirmBackdrop')); });
$('#viewFormatLink').addEventListener('click', (e) => { e.preventDefault(); $('#jsonFormatModalBackdrop').hidden = false; activateModalTrap($('#jsonFormatModalBackdrop')); });
$('#jsonFormatModalClose').addEventListener('click', () => { $('#jsonFormatModalBackdrop').hidden = true; deactivateModalTrap($('#jsonFormatModalBackdrop')); });
$('#copyTemplateBtn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(document.querySelector('.json-format-example').textContent); } catch (e) {}
});
$('#downloadTemplateBtn').addEventListener('click', () => {
  const pre = document.querySelector('.json-format-example');
  if (!pre) return;
  const blob = new Blob([pre.textContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'vault-backup-template.json'; a.click();
  URL.revokeObjectURL(url);
});
$('#seedDemoBtn').addEventListener('click', () => {
  if (confirm(t('settings.loadConfirm'))) {
    saveSnapshot();
    data = demoData();
    save();
    refreshCurrent();
    updateLastExportInfo();
    if (location.hash !== '#/bookmarks') location.hash = '#/bookmarks';
  }
});
$('#emptyTrashBtn').addEventListener('click', () => {
  if (confirm(t('trash.emptyConfirm'))) {
    data.trash = [];
    save();
    refreshCurrent();
  }
});

function showToast(message, kind, action) {
  const container = $('#toastContainer');
  if (!container) return;
  const div = document.createElement('div');
  div.className = kind === 'error' ? 'toast error' : 'toast';
  const text = document.createElement('span');
  text.textContent = message;
  div.appendChild(text);
  if (action && typeof action.onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      action.onAction();
      if (div.parentNode) div.parentNode.removeChild(div);
    });
    div.appendChild(btn);
  }
  container.appendChild(div);
  setTimeout(() => { if (div.parentNode) div.parentNode.removeChild(div); }, (action && action.duration) || 3000);
}
function formatBytes(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0, x = v;
  while (x >= 1024 && i < units.length - 1) { x /= 1024; i++; }
  return (x >= 10 ? String(Math.round(x)) : x.toFixed(1).replace(/\.0$/, '')) + ' ' + units[i];
}
async function updateStorageUsage() {
  const el = $('#storageUsage');
  if (!el) return;
  try {
    if (!navigator.storage || typeof navigator.storage.estimate !== 'function') throw new Error('unsupported');
    const est = await navigator.storage.estimate();
    el.textContent = t('settings.storageUsage')
      .replace('{used}', formatBytes(est.usage))
      .replace('{quota}', formatBytes(est.quota));
  } catch (e) {
    el.textContent = t('settings.storageUnavailable');
  }
}
function updateLastExportInfo() {
  const el = $('#exportHelp');
  if (!el) return;
  let date = t('settings.neverExport');
  try {
    const raw = localStorage.getItem('vault.lastExport');
    if (raw) date = new Date(raw).toLocaleDateString(lang === 'id' ? 'id-ID' : lang === 'zh' ? 'zh-CN' : 'en-US');
  } catch (e) {}
  const count = Array.isArray(data.assets) ? data.assets.length : 0;
  const msg = t('settings.exportHelp');
  el.textContent = msg.replace('{date}', date).replace('{count}', String(count));
  syncExportReminder();
  syncSnapshotRow();
  updateStorageUsage();
}
/* ---------- collapsible sidebar (icon rail) + mobile menu ---------- */
const SIDEBAR_KEY = 'vault.sidebarCollapsed';
let sidebarCollapsed = false;
function setSidebarCollapsed(collapsed, persist = true) {
  sidebarCollapsed = collapsed;
  const app = $('.app');
  if (app) app.classList.toggle('sidebar-collapsed', collapsed);
  const toggle = $('#sidebarToggle');
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.setAttribute('aria-label', collapsed ? 'Buka sidebar' : 'Ciutkan sidebar');
    toggle.setAttribute('title', collapsed ? 'Buka sidebar' : 'Ciutkan sidebar');
  }
  if (persist) {
    try { localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0'); } catch (e) {}
  }
}
try { sidebarCollapsed = localStorage.getItem(SIDEBAR_KEY) === '1'; } catch (e) {}
setSidebarCollapsed(sidebarCollapsed, false);
const sidebarToggle = $('#sidebarToggle');
if (sidebarToggle) sidebarToggle.addEventListener('click', () => {
  setSidebarCollapsed(!sidebarCollapsed);
});
$('#menuToggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
const sidebarClose = $('#sidebarClose');
if (sidebarClose) sidebarClose.addEventListener('click', () => $('#sidebar').classList.remove('open'));

/* ---------- dark mode ---------- */
let darkMode = false;
try { darkMode = localStorage.getItem('vault.theme') === 'dark'; } catch (e) {}
function applyTheme(dark) {
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
}
applyTheme(darkMode);
const darkModeToggle = $('#darkModeToggle');
if (darkModeToggle) darkModeToggle.checked = darkMode;
if (darkModeToggle) darkModeToggle.addEventListener('change', () => {
  darkMode = darkModeToggle.checked;
  try { localStorage.setItem('vault.theme', darkMode ? 'dark' : 'light'); } catch (e) {}
  applyTheme(darkMode);
});

/* ---------- language ---------- */
const langSelect = $('#langSelect');
if (langSelect) {
  langSelect.value = lang;
  langSelect.addEventListener('change', () => setLang(langSelect.value));
}
applyLang();

/* ---------- init ---------- */
updateLastExportInfo();
route();
if (!location.hash) location.hash = '#/bookmarks';
