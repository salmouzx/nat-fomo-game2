# gbl-starter-a

Starter repository untuk gim petualangan naratif **Track A** berbasis **Vite**, **TypeScript**, dan **Phaser 3.90**.

## Struktur Folder

- `index.html` — Halaman utama gim Phaser 3.
- `sprite-tool.html` — Halaman standalone **Alat Perakit Sprite** (`/sprite-tool.html`).
- `vite.config.ts` — Konfigurasi Vite multi-page (`index.html` dan `sprite-tool.html`).
- `src/` — Kode sumber utama aplikasi:
  - `src/systems/` — Modul sistem gim (`loader.ts`, `state.ts`, `validator.ts`, `qaDebug.ts`, `qaDebug.css`).
  - `src/scenes/` — Scene Phaser (`BootScene.ts`, `MainMenuScene.ts`).
  - `src/tools/` — Alat bantu developer di browser (`spriteLayout.ts`, `spriteAssembler.ts`, `spriteAssembler.css`).
  - `src/types/` — Definisi tipe TypeScript (`game.ts`, `bab.ts`, `mekanik.ts`, `state.ts`, `validator.ts`, `index.ts`).
- `src/data/` — Data konten gim dalam format JSON:
  - `game.json` — Konfigurasi indikator (0–5), flag, urutan `ending`, dan `debrief`.
  - `babN.json` (mis. `bab1.json`) — Data bab, objek interaktif, dan keputusan.
  - `mN.json` (mis. `m1.json`) — Data mekanik pendukung (durasi, aturan skor, hint, dan item/soal).
- `public/assets/` — Tempat menyimpan aset gambar, spritesheet (`public/assets/sprites/`), dan audio yang direferensikan oleh JSON.
- `tools/` — Skrip CLI utilitas dan validator (`tools/validate.ts`).
- `tests/` — Unit test Node (`state.test.ts`, `spriteLayout.test.ts`).

## Perintah Terminal

```bash
# Memasang dependensi proyek
npm install

# Menjalankan server pengembangan lokal
npm run dev

# Menjalankan unit test (state engine & layout/atlas sprite)
npm test

# Memvalidasi data JSON (ID ganda, tujuan lanjutKe, ketercapaian alur/ending, dan aset)
npm run validate

# Memeriksa tipe TypeScript dan membangun bundle produksi (index.html + sprite-tool.html)
npm run build
```

## QA Debug Mode (`?qa=1`)

Saat gim dijalankan di browser, `BootScene` otomatis menginisialisasi state (`initState`), menjalankan `validateGameData()`, dan menyimpan hasilnya ke objek global `window.__GBL_DEBUG__`.

- **Mode normal** (`http://localhost:5173/`): gim tampil bersih tanpa panel QA.
- **Mode QA** (`http://localhost:5173/?qa=1`): tambahkan parameter `?qa=1` di belakang URL untuk memunculkan tombol/panel overlay **QA Debug Mode** di pojok kanan atas (bisa dibuka/dilipat juga dengan pintasan keyboard **`F9`**).

Isi panel QA Debug Mode:
1. **Validasi** — Ringkasan `totalId`, `lanjutKe`, `ending`, `aset`, daftar error/peringatan + lokasi JSON, dan tombol **Validasi Ulang**.
2. **State** — Ubah nilai indikator (`0–5`), toggle/tambah flag uji, tombol **Reset State**, dan kartu **Simulasi Ending Aktif** secara real-time.
3. **Alur** — Daftar Scene Phaser (Mulai/Restart) serta tombol **Lompat QA** ke target `bab`, `mekanik`, atau `ending` (memperbarui state, memancarkan event `qa:jump` di `game.events`, dan berpindah scene jika sudah terdaftar).
4. **Alat** — Tautan cepat ke **Alat Perakit Sprite** (`/sprite-tool.html`) dan tombol **Salin Snapshot QA (JSON)**.

Selain lewat panel, DevTools Console tetap dapat memeriksa `window.__GBL_DEBUG__`:
- `qaMode` — Status aktif mode QA (`true` saat `?qa=1`).
- `data` — Seluruh data JSON yang dimuat (`game`, `bab`, `mekanik`).
- `validasi` — Hasil validasi (`valid`, `errors`, `warnings`, `ringkasan`).
- `waktuValidasi` — Timestamp saat validasi dijalankan.
- `state` — Instance `GameStateStore` aktif (`getSnapshot()`, `setIndikator()`, `setFlag()`, `evaluasiEnding()`, `reset()`).
- `qa` — Kontrol panel QA (`bukaPanel()`, `tutupPanel()`, `togglePanel()`, `lompatKe()`, `validasiUlang()`).

## Alat Perakit Sprite (`/sprite-tool.html`)

Buka langsung di browser pada:

```text
http://localhost:5173/sprite-tool.html
```

*(atau klik tombol **Buka Alat Perakit Sprite** di tab **Alat** pada QA Debug Mode `?qa=1`).*

Alur kerja cepat:
1. Tarik & lepas beberapa file frame gambar (`PNG`, `WebP`, `SVG`, `GIF`) — atau klik **Muat Frame Contoh (4 Frame)** untuk langsung mencoba.
2. Atur urutan/nama frame, **Sprite Key**, jumlah kolom, padding, mode ukuran sel (`Auto` / `Manual`), dan perataan.
3. Cek hasil secara langsung pada **Preview Animasi** (atur FPS, Zoom, Play/Pause, scrub frame) dan **Preview Spritesheet**.
4. Klik **Unduh Spritesheet (`.png`)** dan **Unduh Atlas Phaser (`.json`)**, lalu simpan ke `public/assets/sprites/`.
5. Klik **Salin Snippet** untuk menempel kode `scene.load.atlas(...)`, `scene.anims.create(...)`, dan path aset JSON Track A ke `src/systems/loader.ts` & file JSON data.

## Alur Kerja Git

- Buat branch fitur baru dari `main` sebelum mengerjakan perubahan (misalnya `git checkout -b feat/nama-fitur`).
- Pastikan `npm test`, `npm run validate`, dan `npm run build` lolos sebelum melakukan commit.
- Ajukan **Pull Request** ke branch `main` untuk review; **jangan push langsung ke branch `main`**.
