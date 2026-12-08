# gbl-starter-a

Starter repository untuk gim petualangan naratif **Track A** berbasis **Vite**, **TypeScript**, dan **Phaser 3.90**.

## Struktur Folder

- `src/` — Kode sumber utama aplikasi:
  - `src/systems/` — Modul sistem gim (`loader.ts`, `state.ts`, `validator.ts`).
  - `src/scenes/` — Scene Phaser (`BootScene.ts`, `MainMenuScene.ts`).
  - `src/types/` — Definisi tipe TypeScript (`game.ts`, `bab.ts`, `mekanik.ts`, `validator.ts`, `index.ts`).
- `src/data/` — Data konten gim dalam format JSON:
  - `game.json` — Konfigurasi indikator (0–5), flag, urutan `ending`, dan `debrief`.
  - `babN.json` (mis. `bab1.json`) — Data bab, objek interaktif, dan keputusan.
  - `mN.json` (mis. `m1.json`) — Data mekanik pendukung (durasi, aturan skor, hint, dan item/soal).
- `public/assets/` — Tempat menyimpan aset gambar dan audio yang direferensikan oleh JSON.
- `tools/` — Skrip CLI utilitas dan validator (`tools/validate.ts`).

## Perintah Terminal

```bash
# Memasang dependensi proyek
npm install

# Menjalankan server pengembangan lokal
npm run dev

# Memvalidasi data JSON (ID ganda, tujuan lanjutKe, ketercapaian alur/ending, dan aset)
npm run validate

# Memeriksa tipe TypeScript dan membangun bundle produksi
npm run build
```

## QA Debug Mode (`?qa=1`)

Saat gim dijalankan di browser, `BootScene` otomatis menjalankan `validateGameData()` dan menyimpan hasilnya ke objek global `window.__GBL_DEBUG__`.

Untuk mengaktifkan QA Debug Mode, tambahkan parameter `?qa=1` pada URL lokal, misalnya:

```text
http://localhost:5173/?qa=1
```

Buka DevTools Console pada browser dan periksa `window.__GBL_DEBUG__` untuk melihat:
- `qaMode` — Status aktif mode QA (`true` saat `?qa=1`).
- `data` — Seluruh data JSON yang dimuat (`game`, `bab`, `mekanik`).
- `validasi` — Hasil validasi (`valid`, `errors`, `warnings`, `ringkasan`).
- `waktuValidasi` — Timestamp saat validasi dijalankan.

## Alur Kerja Git

- Buat branch fitur baru dari `main` sebelum mengerjakan perubahan (misalnya `git checkout -b feat/nama-fitur`).
- Pastikan `npm run validate` dan `npm run build` lolos sebelum melakukan commit.
- Ajukan **Pull Request** ke branch `main` untuk review; **jangan push langsung ke branch `main`**.
