# Vault

File storage catalog and 3-2-1 backup checker: know where every file lives, and whether each asset has **3 copies, on 2 different media, with 1 offsite copy**.

Local-first: all data stays on your device (`localStorage`), with no server and no account. The interface is available in Indonesian (default), English and Chinese.

![Assets page with sample data](docs/screenshot-aset.png)

## Features

- **Storage locations** — cloud drive, HDD, SSD, SD card, NAS, object storage, magnetic tape, optical disc and more; each with a name, a general path or URL, and a note.
- **Assets** — title, tags, notes and up to one copy per storage location, each copy with a role (primary, secondary, offsite) and its own folder/file path.
- **3-2-1 compliance** — every asset is checked for 3 copies, 2 different media types and 1 offsite copy, with human-readable reasons ("Single copy", "Missing offsite", "Single media", ...).
- **Data integrity check** — duplicate asset titles, the same storage & path used twice, and storages sharing one path.
- **Three asset views** — Details table, List and Cards grid, with sorting, filters (search, tag, storage, copies) and pagination.
- **More pages** — Archive, Trash (restorable), Settings.
- **JSON catalog export/import**, sample data, dark mode, and offline support as a PWA.

The 3-2-1 page shows which assets are incomplete, plus the integrity check:

![3-2-1 backup page](docs/screenshot-backup.png)

## Running

No build step and no dependencies. Just serve this folder as a static site:

```bash
npx serve .
```

Then open the address it prints. Opening `index.html` directly over `file://` works for most features, but the service worker (offline mode) only runs on `http://localhost` or HTTPS.

To deploy: any static host (GitHub Pages, Netlify, Vercel, ...).

## Project structure

```
index.html              # app shell, all views and modals
assets/
  app.css               # design tokens, light and dark themes
  app.js                # data model, i18n (id/en/zh), all behavior
  charts.js             # small SVG charts
  icon.svg              # app icon
manifest.webmanifest    # PWA metadata
sw.js                   # service worker (offline cache)
llms.txt                # app summary for AI assistants
robots.txt              # crawler rules
```

## Pages (hash routes)

| Route | Contents |
| --- | --- |
| `#/bookmarks` | Assets and their copies per storage, with filters |
| `#/storage` | Storage locations (Details table or Cards) |
| `#/backup` | 3-2-1 compliance summary and data integrity check |
| `#/archive` | Archived assets |
| `#/trash` | Deleted items, restorable |
| `#/settings` | Language, dark mode, export/import, sample data, delete all |

## Data format

Export/import uses JSON version 4:

```json
{
  "version": 4,
  "storage": [
    { "id": "s1", "name": "Seagate Backup Plus", "type": "hdd", "path": "D:\\", "note": "" }
  ],
  "assets": [
    {
      "id": "a1",
      "title": "Thesis",
      "tags": ["college"],
      "notes": "",
      "archived": false,
      "copies": [{ "locationId": "s1", "role": "primary", "path": "D:\\thesis" }]
    }
  ],
  "trash": []
}
```

## Privacy

No server, no account, no analytics. Data only leaves the device if you export it yourself.

## License

[GPL-3.0](LICENSE) © 2026 Vault contributors

Free to use, modify and redistribute, provided that distributed derivative versions stay open source under the same license.
