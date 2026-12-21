# Vault

Katalog penyimpanan file dan pemeriksa aturan backup **3-2-1** (3 salinan, 2 media berbeda, 1 offsite). Vault mencatat di mana setiap file atau folder disimpan, lalu menunjukkan aset mana yang backup-nya belum lengkap.

Local-first: semua data tersimpan di perangkat Anda (`localStorage`), tanpa server dan tanpa akun. Antarmuka tersedia dalam Bahasa Indonesia (bawaan), Inggris, dan Mandarin.

![Halaman Aset dengan data contoh](docs/screenshot-aset.png)

## Fitur

- **Lokasi penyimpanan** — cloud drive, HDD, SSD, SD card, NAS, object storage, tape, optical disc, dan lainnya; masing-masing punya nama, path/URL umum, dan catatan.
- **Aset** — judul, tag, catatan, dan maksimal satu salinan per lokasi penyimpanan, dengan peran (primer, sekunder, offsite) serta path-nya sendiri.
- **Pemeriksaan 3-2-1** — tiap aset dicek: 3 salinan, 2 jenis media berbeda, 1 salinan offsite, lengkap dengan alasan yang mudah dibaca ("Salinan tunggal", "Offsite belum ada", ...).
- **Pemeriksaan integritas data** — judul aset duplikat, lokasi & path yang sama dipakai dua kali, dan penyimpanan yang berbagi satu path.
- **Tiga tampilan aset** — tabel Detail, Daftar, dan Kartu, dengan pengurutan, filter (cari, tag, penyimpanan, jumlah salinan), dan paginasi.
- **Halaman lain** — Arsip, Tempat sampah (bisa dipulihkan), Pengaturan.
- **Ekspor/impor katalog JSON**, data contoh, mode gelap, dan dukungan offline sebagai PWA.

Halaman Backup 3-2-1 menunjukkan aset yang belum lengkap beserta pemeriksaan integritas data:

![Pemeriksaan backup 3-2-1](docs/screenshot-backup.png)

## Menjalankan

Tanpa build step dan tanpa dependensi. Cukup sajikan folder ini sebagai situs statis:

```bash
npx serve .
```

lalu buka alamat yang ditampilkan. Membuka `index.html` langsung lewat `file://` juga bisa untuk sebagian besar fitur, tetapi *service worker* (mode offline) hanya aktif via `http://localhost` atau HTTPS.

Untuk deploy: hosting statis apa pun (GitHub Pages, Netlify, Vercel, dll.).

## Struktur proyek

```
index.html              # app shell, semua view dan modal
assets/
  app.css               # design tokens, tema terang dan gelap
  app.js                # model data, i18n (id/en/zh), seluruh perilaku
  charts.js             # grafik SVG kecil
  icon.svg              # ikon aplikasi
manifest.webmanifest    # metadata PWA
sw.js                   # service worker (cache offline)
llms.txt                # ringkasan aplikasi untuk asisten AI
robots.txt              # aturan crawler
```

## Halaman (hash route)

| Rute | Isi |
| --- | --- |
| `#/bookmarks` | Aset dan salinannya di tiap penyimpanan, dengan filter |
| `#/storage` | Lokasi penyimpanan (tabel Detail atau Kartu) |
| `#/backup` | Ringkasan kepatuhan 3-2-1 dan cek integritas data |
| `#/archive` | Aset yang diarsipkan |
| `#/trash` | Item terhapus, bisa dipulihkan |
| `#/settings` | Bahasa, mode gelap, ekspor/impor, data contoh, hapus semua |

## Format data

Ekspor/impor memakai JSON versi 4:

```json
{
  "version": 4,
  "storage": [
    { "id": "s1", "name": "Seagate Backup Plus", "type": "hdd", "path": "D:\\", "note": "" }
  ],
  "assets": [
    {
      "id": "a1",
      "title": "Skripsi",
      "tags": ["kuliah"],
      "notes": "",
      "archived": false,
      "copies": [{ "locationId": "s1", "role": "primary", "path": "D:\\skripsi" }]
    }
  ],
  "trash": []
}
```

## Privasi

Tidak ada server, tidak ada akun, tidak ada analytics. Data hanya keluar dari perangkat jika Anda sendiri mengekspornya.

## Lisensi

[GPL-3.0](LICENSE) © 2026 Vault contributors

Bebas dipakai, diubah, dan didistribusikan ulang, dengan syarat versi turunan yang didistribusikan tetap open source di bawah lisensi yang sama.


