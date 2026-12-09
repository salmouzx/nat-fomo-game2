# Desain QA Debug Mode (`?qa=1`) & Alat Perakit Sprite (`gbl-starter-a`)

**Tanggal:** 2026-12-09  
**Branch:** `salma`  
**Target Repo:** `gbl-starter-a` (Vite 8, TypeScript 7, Phaser 3.90)

---

## 1. Tujuan & Batasan

Melanjutkan starter repository gim petualangan naratif Track A (`gbl-starter-a`) dengan dua alat bantu developer/QA yang langsung bisa dipakai pada starter maupun ketika tim mulai membangun scene gim:

1. **State Engine & QA Debug Mode (`?qa=1`)**: Mengisi pondasi state gim (`indikator 0–5`, `flag`, evaluasi `ending`) dan menghadirkan panel overlay QA yang bisa dilipat/dibuka saat URL memakai `?qa=1`. Gim normal (tanpa `?qa=1`) tetap bersih tanpa overlay.
2. **Alat Perakit Sprite (`/sprite-tool.html`)**: Halaman web terpisah (Vite multi-page) untuk merakit kumpulan gambar frame menjadi spritesheet `.png` + Phaser 3 JSON Hash Atlas `.json` lengkap dengan preview animasi dan snippet integrasi `loader.ts`.

### Batasan Teknis
- Mengikuti aturan `tsconfig.json` yang berlaku (`verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`, `allowImportingTsExtensions`, `noEmit`).
- Tidak menambah dependency runtime eksternal berat; murni TypeScript, Phaser 3.90 (gim utama), dan HTML5 Canvas / DOM API (panel QA & alat perakit sprite).
- Tetap 100% kompatibel dengan `window.__GBL_DEBUG__`, `npm run validate`, dan `npm run build`.
- Semua istilah domain mengikuti konvensi Bahasa Indonesia Track A (`indikator`, `flag`, `bab`, `mekanik`, `ending`, `debrief`).

---

## 2. Arsitektur Tingkat Tinggi

Proyek menggunakan **Vite Multi-Page** (`vite.config.ts`) dengan pemisahan jelas antara modul logika murni (*pure logic*) dan modul antarmuka (*UI*):

```text
index.html                  ──► src/main.ts (Phaser 3)
                                  ├── BootScene.ts ──► state.ts + validator.ts
                                  │                 └── (?qa=1) qaDebug.ts + qaDebug.css
                                  └── MainMenuScene.ts

sprite-tool.html            ──► src/tools/spriteAssembler.ts + spriteAssembler.css
                                  └── src/tools/spriteLayout.ts (pure logic)
```

- **Isolasi Bundle**: Kode editor sprite tidak dimuat di `index.html`, sehingga gim utama tetap ringan.
- **Testabilitas**: Logika inti state (`src/systems/state.ts`) dan layout/atlas sprite (`src/tools/spriteLayout.ts`) tidak bergantung pada DOM maupun Phaser sehingga dapat diuji langsung melalui Node test runner (`node --test`).

---

## 3. Subsistem 1: State Engine (`src/systems/state.ts`)

### Tipe Baru (`src/types/state.ts`, diekspor ulang di `src/types/index.ts`)
- `PosisiAlur`: `{ tipe: 'menu' | 'bab' | 'mekanik' | 'ending'; id: string }`
- `CatatanRiwayatState`: `{ waktu: string; sumber: string; detail: string }`
- `GameStateSnapshot`: `{ indikator: Record<string, number>; flag: FlagMap; posisi: PosisiAlur; riwayat: CatatanRiwayatState[] }`
- `EvaluasiEndingResult`: `{ ending: EndingConfig; debrief: DebriefConfig | null } | null`
- `GameStateListener`: `(snapshot: GameStateSnapshot) => void`
- `GameStateStore`: kontrak operasi state yang dikembalikan oleh `createGameState(gameData)`.

### Perilaku Utama
1. **Inisialisasi**: `createGameState(gameData)` membentuk nilai awal setiap indikator (dijepit ke `[min ?? 0, max ?? 5]`), menyalin `gameData.flag`, menyetel `posisi` awal `{ tipe: 'menu', id: 'MainMenuScene' }`, dan mengosongkan `riwayat`.
2. **Operasi Indikator**:
   - `setIndikator(id, nilai, sumber?)`: jika `id` tidak terdaftar di `gameData.indikator`, kembalikan `false` tanpa melempar error. Jika terdaftar, bulatkan (`Math.round`) dan clamp ke rentang batas indikator (`0–5`), catat riwayat, lalu beri tahu subscriber.
   - `ubahIndikator(id, delta, sumber?)`: menambahkan `delta` terhadap nilai indikator saat ini melalui `setIndikator`.
3. **Operasi Flag**:
   - `setFlag(id, nilai, sumber?)`: menyetel flag boolean (mendukung flag awal maupun flag uji baru) dan memberi tahu subscriber.
   - `hapusFlag(id, sumber?)`: menghapus flag tambahan (bukan error jika tidak ada).
4. **Efek & Kondisi**:
   - `terapkanEfek(efek, sumber?)`: menerapkan perubahan `efek.indikator` dan `efek.flag` secara berurutan.
   - `cekSyarat(syarat)`: mengembalikan `true` jika seluruh rentang indikator (`min..max`) dan seluruh nilai boolean `flag` terpenuhi. Syarat kosong (`{}`) mengembalikan `true`.
   - `evaluasiEnding()`: mengecek `gameData.ending` berurutan dari atas ke bawah; mengembalikan ending pertama yang memenuhi `cekSyarat(ending.syarat)` beserta objek `debrief` yang sesuai `debriefId`.
5. **Navigasi & Reset**:
   - `setPosisi(posisi, sumber?)`: memperbarui posisi alur aktif.
   - `reset()`: mengembalikan indikator, flag, posisi, dan riwayat ke kondisi awal `gameData`.
6. **Runtime Singleton**:
   - `initState(gameData?: GameData)`: bila `gameData` diberikan, membuat dan menyimpan store aktif lalu mengembalikannya; bila dipanggil tanpa argumen, aman tanpa error (kompatibel dengan placeholder lama).
   - `getGameState()`: mengembalikan store aktif atau `null`.

---

## 4. Subsistem 2: QA Debug Mode (`?qa=1`)

### Integrasi `BootScene.ts` & `window.__GBL_DEBUG__`
- `GblDebugState` pada `src/types/validator.ts` diperluas (tanpa menghapus field lama):
  - Field lama tetap: `qaMode`, `data`, `validasi`, `waktuValidasi`.
  - Field baru opsional/terisi saat boot: `state: GameStateStore`, serta `qa: QaDebugController` (`bukaPanel`, `tutupPanel`, `togglePanel`, `lompatKe`, `validasiUlang`).
- Di `BootScene.create()`:
  1. Jalankan `validateGameData(...)` seperti sebelumnya.
  2. Panggil `initState(game)`.
  3. Isi `window.__GBL_DEBUG__`.
  4. Jika `qaMode === true` (`?qa=1`), panggil `mountQaDebugOverlay(this.game, window.__GBL_DEBUG__)` secara idempotent (jika `#gbl-qa-root` sudah terpasang, cukup perbarui binding dan render ulang). Jika `qaMode === false`, tidak ada DOM QA yang dibuat.

### Antarmuka Overlay (`src/systems/qaDebug.ts` & `src/systems/qaDebug.css`)
- **Floating Toggle Pill**: Posisi tetap di pojok kanan atas (`QA • VALID` hijau bila valid, `QA • N ERROR` merah bila ada error). Mendukung pintasan keyboard **`F9`** untuk buka/tutup panel (diabaikan saat fokus mengetik di elemen `INPUT`, `TEXTAREA`, atau `SELECT`).
- **Side Drawer**: Lebar `400px` (`max-width: 92vw`), semi-transparan gelap dengan kontras tinggi, dapat di-scroll independen, dan `pointer-events: none` pada kontainer luar sehingga tidak mengganggu klik pada canvas Phaser saat panel dilipat.
- **4 Tab Panel**:
  1. **Validasi**: Ringkasan angka (`Total ID`, `lanjutKe`, `Ending`, `Aset`), daftar `errors` & `warnings` dengan badge kategori dan lokasi JSON, serta tombol **Validasi Ulang** (menjalankan ulang `validateGameData` pada `debugState.data` dan memperbarui `waktuValidasi`).
  2. **State & Ending**:
     - Setiap indikator dari `game.json` menampilkan nama/id, rentang `min..max`, tombol `-`, slider range, tombol `+`, dan angka aktif.
     - Daftar flag dengan checkbox toggle + tombol hapus, serta form singkat tambah flag uji (`id flag` + tombol **Tambah**).
     - Tombol **Reset State** ke nilai awal `game.json`.
     - Kartu **Simulasi Ending Aktif** yang otomatis diperbarui setiap state berubah, menampilkan `ending.id`, `ending.judul`, `debriefId`, dan cuplikan `refleksi` (atau peringatan jika belum ada ending yang cocok).
  3. **Alur & Scene**:
     - Daftar seluruh Scene yang terdaftar di `game.scene.scenes` dengan status (`active` / `sleeping` / `stopped`) dan tombol **Mulai / Restart**.
     - Daftar target alur dari JSON (`bab`, `mekanik`, `ending`) dengan tombol **Lompat QA**: memperbarui `state.setPosisi(...)`, memancarkan event `qa:jump` pada `game.events` dengan payload `{ tipe, id, data }`, dan bila ada scene Phaser yang key-nya cocok (mis. key sama dengan `id`, atau `BabScene` / `MekanikScene` / `EndingScene`) akan memanggil `game.scene.start(sceneKey, { targetId: id, fromQa: true })`. Jika scene belum dibuat di starter, tampilkan banner status informatif tanpa error.
  4. **Alat**:
     - Tombol **Buka Alat Perakit Sprite** yang membuka `/sprite-tool.html` di tab baru.
     - Tombol **Salin Snapshot QA (JSON)** yang menyalin JSON berisi `waktuValidasi`, ringkasan validasi, dan `state.getSnapshot()` ke clipboard (dengan fallback pesan bila clipboard diblokir browser).

---

## 5. Subsistem 3: Alat Perakit Sprite (`/sprite-tool.html`)

### Pure Logic (`src/tools/spriteLayout.ts`)
- **Tipe**:
  - `SpriteFrameMeta`: `{ id: string; name: string; width: number; height: number }`
  - `SpriteLayoutOptions`: `{ key: string; columns: number; padding: number; cellMode: 'auto' | 'manual'; cellWidth: number; cellHeight: number; align: 'center' | 'top-left' }`
  - `PlacedSpriteFrame`: `{ id: string; name: string; index: number; col: number; row: number; cellX: number; cellY: number; drawX: number; drawY: number; width: number; height: number }`
  - `SpriteLayoutResult`: `{ key: string; cellWidth: number; cellHeight: number; columns: number; rows: number; padding: number; sheetWidth: number; sheetHeight: number; frames: PlacedSpriteFrame[]; warnings: string[] }`
- **Fungsi**:
  - `sanitizeSpriteKey(raw: string): string`: membersihkan karakter non-alfanumerik menjadi `_`, fallback ke `'sprite_baru'`.
  - `deduplicateFrameNames(names: string[]): string[]`: memastikan setiap nama frame bersih dan unik (menambahkan akhiran `_2`, `_3`, dst. bila ganda).
  - `computeSpriteLayout(frames, options)`: menghitung ukuran sel, jumlah kolom/baris efektif, dimensi total spritesheet, posisi gambar tiap frame, serta peringatan bila ukuran frame tidak seragam atau melebihi batas sel pada mode manual.
  - `buildPhaserAtlasJson(layout)`: membentuk JSON format **Phaser 3 JSON Hash Atlas** (`frames` & `meta`) siap pakai di `scene.load.atlas(...)`.
  - `buildIntegrationSnippets(layout, fps)`: menghasilkan snippet siap tempel untuk `src/systems/loader.ts` (`load.atlas`), definisi animasi Phaser (`anims.create`), serta contoh path aset JSON Track A (`"sprite": "sprites/<key>.png"`).

### Antarmuka Halaman (`sprite-tool.html`, `src/tools/spriteAssembler.ts`, `src/tools/spriteAssembler.css`)
- **Header Navigasi**: Judul alat + tautan ke **Gim Utama (`/`)** dan **QA Mode (`/?qa=1`)**.
- **Kolom 1 — Input & Daftar Frame**:
  - Zona drag-and-drop dan tombol pilih banyak file gambar (`image/png`, `image/webp`, `image/svg+xml`, `image/gif`).
  - Tombol **Muat Frame Contoh (4 Frame)** yang membuat 4 frame karakter piksel/vektor uji melalui canvas programatik agar pengembang/QA dapat langsung menguji preview animasi dan export tanpa harus menyediakan file PNG terlebih dahulu.
  - Tombol **Kosongkan Semua**.
  - Daftar frame terurut: thumbnail, input rename frame, ukuran `W×H px`, tombol **Naik**, **Turun**, **Duplikat**, dan **Hapus**.
  - Penanganan error: file non-gambar ditolak dengan banner pesan yang jelas tanpa mengganggu frame yang sudah dimuat.
- **Kolom 2 — Pengaturan & Export**:
  - Kontrol: `Sprite Key` (mis. `karakter_jalan`), `Kolom` (`1–32`), `Padding` (`0–64 px`), `Mode Sel` (`Auto` / `Manual W×H`), `Perataan` (`Tengah` / `Kiri-Atas`), checkbox `Tampilkan Garis Grid`.
  - Box peringatan (bila ada warning dari `computeSpriteLayout`).
  - Tombol export (aktif jika minimal 1 frame dimuat):
    - **Unduh Spritesheet (`.png`)** — merender kanvas bersih (tanpa garis grid & latar checkerboard transparan) lalu mengunduh `<key>.png`.
    - **Unduh Atlas Phaser (`.json`)** — mengunduh `<key>.json` hasil `buildPhaserAtlasJson`.
  - Blok kode **Snippet Integrasi (`loader.ts` & JSON)** dengan tombol **Salin Snippet**.
- **Kolom 3 — Preview Langsung**:
  - **Preview Animasi**: kanvas checkerboard transparan, tombol Play/Pause, slider **FPS (`1–30`)**, pilihan **Zoom (`1x`, `2x`, `3x`, `4x`)**, slider scrub frame manual, serta label frame aktif (`Frame 2/4 • idle_2`).
  - **Preview Spritesheet**: kanvas hasil susunan seluruh frame dengan garis batas sel opsional serta metadata ukuran total (`W × H px`, jumlah frame, kolom × baris).

---

## 6. Konfigurasi Build & Dokumentasi

- **`vite.config.ts`**:
  - Mengonfigurasi `build.rollupOptions.input` dengan dua entry:
    - `main`: `index.html`
    - `spriteTool`: `sprite-tool.html`
- **`README.md`**:
  - Memperbarui **Struktur Folder** (menambahkan `sprite-tool.html`, `vite.config.ts`, `src/systems/qaDebug.ts`, `src/tools/`).
  - Memperbarui bagian **QA Debug Mode (`?qa=1`)** menjelaskan panel overlay, pintasan `F9`, tab validasi/state/alur/alat, dan `window.__GBL_DEBUG__`.
  - Menambahkan bagian **Alat Perakit Sprite (`/sprite-tool.html`)** menjelaskan cara membuka halaman, merakit frame, export PNG + JSON Atlas ke `public/assets/sprites/`, dan menyalin snippet ke `loader.ts`.

---

## 7. Strategi Pengujian & Verifikasi

1. **Unit Test (`node --test`)**:
   - `tests/state.test.ts`: menguji inisialisasi state, clamp indikator `0–5`, `ubahIndikator`, `setFlag`/`hapusFlag`, `terapkanEfek`, `cekSyarat`, urutan prioritas `evaluasiEnding` (atas-ke-bawah), `reset`, dan `subscribe`.
   - `tests/spriteLayout.test.ts`: menguji `sanitizeSpriteKey`, `deduplicateFrameNames`, `computeSpriteLayout` (mode `auto` & `manual`, alignment `center` & `top-left`, padding, multi-baris, warnings), `buildPhaserAtlasJson`, dan `buildIntegrationSnippets`.
2. **Validasi & Build Repo**:
   - `npm run validate` wajib lolos tanpa error.
   - `npm run build` (`tsc && vite build`) wajib lolos dan menghasilkan `dist/index.html` serta `dist/sprite-tool.html`.
3. **Verifikasi Browser**:
   - Buka `/` (pastikan tidak ada overlay QA).
   - Buka `/?qa=1` (verifikasi badge/drawer QA, tab Validasi, ubah indikator & cek simulasi ending, tab Alur, tombol buka Alat Perakit Sprite).
   - Buka `/sprite-tool.html` (verifikasi Muat Frame Contoh, ubah kolom/padding/FPS, preview animasi & spritesheet, export PNG/JSON, dan salin snippet).
