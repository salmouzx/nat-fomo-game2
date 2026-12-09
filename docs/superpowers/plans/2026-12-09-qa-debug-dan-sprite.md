# QA Debug Mode (`?qa=1`) & Alat Perakit Sprite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun pondasi State Engine + QA Debug Mode interaktif (`?qa=1`) dan halaman terpisah Alat Perakit Sprite (`/sprite-tool.html`) di atas starter `gbl-starter-a` pada branch `salma`.

**Architecture:** Menggunakan Vite Multi-Page (`index.html` untuk gim utama Phaser 3 + DOM overlay QA saat `?qa=1`, dan `sprite-tool.html` untuk editor perakit sprite berbasis HTML5 Canvas). Logika inti state (`src/systems/state.ts`) dan layout/atlas sprite (`src/tools/spriteLayout.ts`) dipisahkan sebagai modul TypeScript murni tanpa ketergantungan DOM/Phaser agar dapat diuji langsung dengan `node --test`.

**Tech Stack:** Vite 8.4, TypeScript 7.0 (strict + `erasableSyntaxOnly` + `verbatimModuleSyntax`), Phaser 3.90, Node.js 22 (`node --test`), HTML5 Canvas API.

**Spec:** `docs/superpowers/specs/2026-12-09-qa-debug-dan-sprite-design.md`

## Global Constraints

- Patuhi seluruh aturan `tsconfig.json`: `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true` (tanpa `enum`/parameter properties), `noUnusedLocals: true`, `noUnusedParameters: true`, `allowImportingTsExtensions: true`.
- Tidak menambah dependency runtime eksternal baru di `package.json`.
- Pertahankan kompatibilitas penuh field lama `window.__GBL_DEBUG__` (`qaMode`, `data`, `validasi`, `waktuValidasi`).
- Istilah domain menggunakan Bahasa Indonesia sesuai skema Track A (`indikator`, `flag`, `bab`, `mekanik`, `ending`, `debrief`).
- `npm run validate` dan `npm run build` (`tsc && vite build`) wajib lolos tanpa error; semua perubahan dikerjakan di branch `salma`.

## Review Focus

1. **Nilai indikator di luar batas, desimal, atau ID tidak dikenal (`state.ts`)**: `setIndikator`/`ubahIndikator` membulatkan & menjepit ke `[min..max]` (`0–5`), serta mengembalikan `false` tanpa mengubah state saat ID tidak terdaftar di `game.json` → diuji di Task 1.
2. **Syarat flag `false` untuk kunci yang belum ada di `game.flag` (`state.ts`)**: `cekSyarat` memperlakukan flag yang belum terdefinisi sebagai `false` agar kondisi `{ flag: { x: false } }` bekerja konsisten → diuji di Task 1.
3. **Idempotency overlay QA saat `BootScene` di-restart (`qaDebug.ts`)**: memanggil `mountQaDebugOverlay` berulang kali tidak menggandakan `#gbl-qa-root` maupun listener keyboard `F9` → diimplementasi & diverifikasi di Task 2.
4. **Input kosong, kolom tidak valid, dan nama frame/key duplikat atau bersimbol (`spriteLayout.ts`)**: daftar frame kosong menghasilkan dimensi `0×0` tanpa `NaN`, kolom dijepit ke `1..N`, key disanitasi, dan nama frame dideduplikasi unik (`_2`, `_3`) → diuji di Task 3.
5. **Frame tak seragam atau melebihi sel manual (`spriteLayout.ts`)**: menghasilkan pesan peringatan terstruktur sambil tetap menghitung koordinat valid untuk kanvas & JSON atlas → diuji di Task 3.

---

### Task 1: State Engine Track A (`state.ts`)

**Files:**
- Create: `src/types/state.ts`
- Modify: `src/types/index.ts:1-34`
- Modify: `src/systems/state.ts:1-3`
- Test: `tests/state.test.ts`

**Interfaces:**
- Consumes: `DebriefConfig`, `EndingConfig`, `FlagMap`, `GameData`, `SyaratKondisi` (`src/types/game.ts`), `EfekPerubahan` (`src/types/bab.ts`).
- Produces:
  - `src/types/state.ts`: `PosisiAlur`, `CatatanRiwayatState`, `GameStateSnapshot`, `EvaluasiEndingResult`, `GameStateListener`, `GameStateStore` (diekspor ulang di `src/types/index.ts`).
  - `src/systems/state.ts`: `createGameState(gameData: GameData): GameStateStore`, `initState(gameData?: GameData): GameStateStore | null`, `getGameState(): GameStateStore | null`.

- [ ] **Step 1: Definisikan tipe state di `src/types/state.ts` dan ekspor ulang di `src/types/index.ts`**

Tipe yang diekspor dari `src/types/state.ts`:
- `PosisiAlur`: `{ tipe: 'menu' | 'bab' | 'mekanik' | 'ending'; id: string }`
- `CatatanRiwayatState`: `{ waktu: string; sumber: string; detail: string }`
- `GameStateSnapshot`: `{ indikator: Record<string, number>; flag: FlagMap; posisi: PosisiAlur; riwayat: CatatanRiwayatState[] }`
- `EvaluasiEndingResult`: `{ ending: EndingConfig; debrief: DebriefConfig | null } | null`
- `GameStateListener`: `(snapshot: GameStateSnapshot) => void`
- `GameStateStore`: method `getGameData()`, `getSnapshot()`, `setIndikator(id, nilai, sumber?)`, `ubahIndikator(id, delta, sumber?)`, `setFlag(id, nilai, sumber?)`, `hapusFlag(id, sumber?)`, `terapkanEfek(efek, sumber?)`, `cekSyarat(syarat)`, `evaluasiEnding()`, `setPosisi(posisi, sumber?)`, `reset()`, `subscribe(listener)`.

- [ ] **Step 2: Tulis unit test gagal di `tests/state.test.ts`**

Cakupan test (`node:test` + `node:assert/strict`):
- `menginisialisasi indikator dan flag dari game.json` (nilai awal di-clamp sesuai `min..max`, posisi awal `{ tipe: 'menu', id: 'MainMenuScene' }`).
- `menjepit nilai indikator desimal dan di luar batas serta menolak id tak dikenal` (`setIndikator('ind_a', 9)` → `5`, `setIndikator('ind_a', -2)` → `0`, `setIndikator('ind_a', 2.6)` → `3`, `setIndikator('tidak_ada', 3)` → `false` & tidak menambah kunci).
- `menerapkan efek perubahan indikator dan flag serta memanggil subscriber` (`terapkanEfek`, `ubahIndikator`, `setFlag`, `hapusFlag`, `subscribe` + fungsi unsubscribe).
- `mengevaluasi syarat dengan flag false yang belum terdaftar` (`cekSyarat({ flag: { rahasia: false } }) === true`, syarat `{}` === `true`).
- `mengevaluasi ending secara berurutan dari atas ke bawah dan mengambil debrief` (ending pertama yang cocok dipilih beserta `debrief` dari `debriefId`; bila tidak ada yang cocok kembalikan `null`).
- `mereset state ke nilai awal game.json` (`reset()` mengembalikan indikator, flag, posisi, dan riwayat).

- [ ] **Step 3: Jalankan test dan pastikan gagal (RED)**

Run: `node --test tests/state.test.ts`  
Expected: FAIL karena `createGameState` belum diimplementasikan di `src/systems/state.ts`.

- [ ] **Step 4: Implementasikan `src/systems/state.ts`**

Implementasikan `createGameState(gameData: GameData): GameStateStore`, `initState(gameData?: GameData): GameStateStore | null`, dan `getGameState(): GameStateStore | null` dengan snapshot defensif (shallow copy pada `indikator`, `flag`, `posisi`, `riwayat`) dan clamping `Math.max(min, Math.min(max, Math.round(nilai)))`.

- [ ] **Step 5: Jalankan test dan pastikan lulus (GREEN)**

Run: `node --test tests/state.test.ts`  
Expected: Semua test PASS (0 failed).

- [ ] **Step 6: Commit Task 1**

Run: `git add src/types/state.ts src/types/index.ts src/systems/state.ts tests/state.test.ts` lalu `git commit -m "feat: implementasi state engine Track A dan unit test"`.

---

### Task 2: QA Debug Mode Overlay (`?qa=1`) & Integrasi `BootScene`

**Files:**
- Modify: `src/types/validator.ts:44-59`
- Modify: `src/types/index.ts:26-34`
- Create: `src/systems/qaDebug.css`
- Create: `src/systems/qaDebug.ts`
- Modify: `src/scenes/BootScene.ts:1-51`

**Interfaces:**
- Consumes: `initState`, `GameStateStore`, `PosisiAlur` (Task 1); `validateGameData` (`src/systems/validator.ts`); `GblDebugState` (`src/types/validator.ts`).
- Produces:
  - `src/types/validator.ts`: `QaJumpPayload`, `QaDebugController`, dan perluasan `GblDebugState` (menambah `state?: GameStateStore` dan `qa?: QaDebugController`).
  - `src/systems/qaDebug.ts`: `mountQaDebugOverlay(game: Phaser.Game, debugState: GblDebugState): QaDebugController`.

- [ ] **Step 1: Perluas tipe di `src/types/validator.ts` dan ekspor ulang di `src/types/index.ts`**

Tambahkan `QaJumpPayload` (`{ tipe: PosisiAlur['tipe']; id: string; data?: unknown }`) dan `QaDebugController` (`{ bukaPanel(): void; tutupPanel(): void; togglePanel(): void; lompatKe(tipe: PosisiAlur['tipe'], id: string): string; validasiUlang(): ValidationResult }`), lalu tambahkan field opsional `state?: GameStateStore` dan `qa?: QaDebugController` pada `GblDebugState`.

- [ ] **Step 2: Buat styling terisolasi di `src/systems/qaDebug.css`**

Desain overlay gelap semi-transparan dengan prefix kelas `.gbl-qa-*`:
- `#gbl-qa-root`: `position: fixed; inset: 0; z-index: 9999; pointer-events: none;`.
- `.gbl-qa-toggle`: pill kanan atas (`pointer-events: auto`), indikator hijau (`--valid`) atau merah (`--error`).
- `.gbl-qa-drawer`: panel kanan lebar `400px` (`max-width: 92vw`), `pointer-events: auto`, tab bar 4 tab, kartu ringkasan, kontrol slider/stepper indikator, daftar flag, kartu simulasi ending, daftar scene & target alur, serta banner status aksi.

- [ ] **Step 3: Implementasikan `mountQaDebugOverlay` di `src/systems/qaDebug.ts`**

Pastikan:
- **Idempotent**: simpan controller aktif pada elemen/modul; bila `#gbl-qa-root` sudah ada (mis. saat `BootScene` di-restart), perbarui referensi `game`/`debugState`, re-subscribe ke `state` terbaru, dan render ulang tanpa menggandakan DOM maupun event listener `keydown` (`F9`).
- Shortcut `F9` mengabaikan event saat `document.activeElement` adalah `INPUT`, `TEXTAREA`, atau `SELECT`.
- **Tab Validasi**: tampilkan ringkasan (`totalId`, `totalLanjutKe`, `totalEnding`, `totalAset`), daftar `errors` & `warnings`, serta tombol **Validasi Ulang** yang memanggil `validateGameData` dan memperbarui `debugState.validasi` & `waktuValidasi`.
- **Tab State & Ending**: kontrol `-`, range slider, `+` untuk tiap indikator; checkbox toggle + tombol hapus untuk flag + form tambah flag baru; tombol **Reset State**; dan kartu **Simulasi Ending Aktif** yang diperbarui real-time dari `state.evaluasiEnding()`.
- **Tab Alur & Scene**: daftar `game.scene.scenes` (key + status aktif + tombol Start/Restart) dan daftar target JSON (`bab`, `mekanik`, `ending`) dengan tombol **Lompat QA** yang memperbarui `state.setPosisi`, memancarkan `game.events.emit('qa:jump', payload)`, dan berpindah ke scene Phaser yang cocok jika terdaftar (atau tampilkan banner status bila scene target belum dibuat di starter).
- **Tab Alat**: tautan/tombol buka `/sprite-tool.html` di tab baru dan tombol **Salin Snapshot QA (JSON)** dengan feedback visual.

- [ ] **Step 4: Integrasikan `initState` dan `mountQaDebugOverlay` di `src/scenes/BootScene.ts`**

Di `BootScene.create()`:
- Panggil `const state = initState(game)`.
- Simpan `state` ke `window.__GBL_DEBUG__`.
- Bila `qaMode` adalah `true`, panggil `window.__GBL_DEBUG__.qa = mountQaDebugOverlay(this.game, window.__GBL_DEBUG__)`.
- Bila `qaMode` adalah `false`, jangan mount overlay QA sama sekali.

- [ ] **Step 5: Verifikasi type-check dan validasi**

Run: `npx tsc --noEmit; npm run validate`  
Expected: 0 error TypeScript dan status `VALID`.

- [ ] **Step 6: Commit Task 2**

Run: `git add src/types/validator.ts src/types/index.ts src/systems/qaDebug.css src/systems/qaDebug.ts src/scenes/BootScene.ts` lalu `git commit -m "feat: tambah panel overlay QA debug mode (?qa=1)"`.

---

### Task 3: Sprite Layout & Phaser 3 Atlas Engine (`spriteLayout.ts`)

**Files:**
- Create: `src/tools/spriteLayout.ts`
- Test: `tests/spriteLayout.test.ts`

**Interfaces:**
- Consumes: hanya TypeScript standar (pure module).
- Produces (`src/tools/spriteLayout.ts`):
  - Tipe: `SpriteFrameMeta`, `SpriteLayoutOptions`, `PlacedSpriteFrame`, `SpriteLayoutResult`, `PhaserAtlasFrameEntry`, `PhaserAtlasJson`, `SpriteIntegrationSnippets`.
  - Fungsi: `sanitizeSpriteKey(raw: string): string`, `deduplicateFrameNames(names: string[]): string[]`, `computeSpriteLayout(frames: SpriteFrameMeta[], options: SpriteLayoutOptions): SpriteLayoutResult`, `buildPhaserAtlasJson(layout: SpriteLayoutResult): PhaserAtlasJson`, `buildIntegrationSnippets(layout: SpriteLayoutResult, fps: number): SpriteIntegrationSnippets`.

- [ ] **Step 1: Tulis unit test gagal di `tests/spriteLayout.test.ts`**

Cakupan test (`node:test` + `node:assert/strict`):
- `mensanitasi key sprite dengan spasi, simbol, atau string kosong` (`"Karakter Idle 01!"` → `"karakter_idle_01"`, `""` → `"sprite_baru"`).
- `mendeduplikasi nama frame ganda dan nama kosong` (`["idle", "idle", "", "idle"]` → `["idle", "idle_2", "frame_3", "idle_3"]`).
- `menangani daftar frame kosong secara aman tanpa NaN` (`sheetWidth === 0`, `sheetHeight === 0`, `frames.length === 0`).
- `menghitung grid spritesheet mode auto dengan padding dan multi-baris` (4 frame `32x48`, `columns: 2`, `padding: 4` → `sheetWidth: 68`, `sheetHeight: 100`, koordinat setiap sel & alignment `center` vs `top-left`).
- `melaporkan peringatan untuk ukuran frame tidak seragam dan frame melebihi sel manual` (verifikasi isi `warnings` tidak kosong dan koordinat tetap valid).
- `membentuk Phaser 3 JSON Hash Atlas dan snippet integrasi loader.ts` (verifikasi `frames[name].frame`, `meta.image === "<key>.png"`, `meta.size`, serta snippet mengandung `scene.load.atlas` dan path `sprites/<key>.png`).

- [ ] **Step 2: Jalankan test dan pastikan gagal (RED)**

Run: `node --test tests/spriteLayout.test.ts`  
Expected: FAIL karena `src/tools/spriteLayout.ts` belum ada.

- [ ] **Step 3: Implementasikan `src/tools/spriteLayout.ts`**

Implementasikan seluruh tipe dan fungsi murni sesuai kontrak di atas tanpa ketergantungan DOM.

- [ ] **Step 4: Jalankan test dan pastikan lulus (GREEN)**

Run: `node --test tests/spriteLayout.test.ts`  
Expected: Semua test PASS (0 failed).

- [ ] **Step 5: Commit Task 3**

Run: `git add src/tools/spriteLayout.ts tests/spriteLayout.test.ts` lalu `git commit -m "feat: tambah modul layout spritesheet dan generator atlas Phaser 3"`.

---

### Task 4: Halaman Alat Perakit Sprite (`/sprite-tool.html`) & Vite Multi-Page

**Files:**
- Create: `vite.config.ts`
- Create: `sprite-tool.html`
- Create: `src/tools/spriteAssembler.css`
- Create: `src/tools/spriteAssembler.ts`

**Interfaces:**
- Consumes: `computeSpriteLayout`, `buildPhaserAtlasJson`, `buildIntegrationSnippets`, `sanitizeSpriteKey` (`src/tools/spriteLayout.ts`).
- Produces: Halaman standalone `/sprite-tool.html` yang terbangun sebagai `dist/sprite-tool.html` oleh `vite build`.

- [ ] **Step 1: Buat `vite.config.ts` dengan konfigurasi multi-page**

Konfigurasikan `defineConfig` dengan `build.rollupOptions.input`:
- `main`: `resolve(__dirname, 'index.html')`
- `spriteTool`: `resolve(__dirname, 'sprite-tool.html')`

- [ ] **Step 2: Buat `sprite-tool.html`**

Halaman HTML berjudul `Alat Perakit Sprite — gbl-starter-a`, memuat `<div id="sprite-app"></div>` dan `<script type="module" src="/src/tools/spriteAssembler.ts"></script>`.

- [ ] **Step 3: Buat styling halaman editor di `src/tools/spriteAssembler.css`**

Layout 3 kolom responsif (desktop 3 kolom, tablet/layar sempit bertumpuk rapi), latar gelap konsisten dengan panel QA, pola checkerboard transparan untuk area preview canvas, gaya zona drag-and-drop, daftar kartu frame dengan thumbnail, blok kode snippet, dan banner peringatan/error.

- [ ] **Step 4: Implementasikan `src/tools/spriteAssembler.ts`**

Fitur lengkap sesuai spec:
- Header dengan tautan kembali ke **Gim Utama (`/`)** dan **QA Mode (`/?qa=1`)**.
- Input frame: drag-and-drop & file picker multi-file (menolak file non-gambar dengan pesan jelas), tombol **Muat Frame Contoh (4 Frame)** (menggambar 4 frame karakter uji di offscreen canvas), dan tombol **Kosongkan**.
- Daftar frame: thumbnail preview, input rename, info dimensi, tombol **Naik**, **Turun**, **Duplikat**, **Hapus** (membebaskan object URL saat dihapus).
- Pengaturan rakitan: `Sprite Key`, `Kolom`, `Padding`, `Mode Sel (Auto/Manual W×H)`, `Perataan (Tengah/Kiri-Atas)`, toggle `Tampilkan Grid`, dan kotak peringatan dari `computeSpriteLayout`.
- Preview langsung:
  - **Preview Animasi**: kanvas checkerboard, Play/Pause, slider FPS (`1–30`), zoom (`1x–4x`), scrub frame manual, dan status frame aktif.
  - **Preview Spritesheet**: render penuh ke kanvas dengan garis grid opsional & metadata akhir (`W × H px`).
- Export:
  - **Unduh PNG (`<key>.png`)**: render ke offscreen canvas transparan (tanpa grid) → `toBlob('image/png')` → unduh file.
  - **Unduh Atlas Phaser (`<key>.json`)**: serialisasi `buildPhaserAtlasJson` rapi (`JSON.stringify(..., null, 2)`).
  - **Salin Snippet**: menampilkan dan menyalin snippet dari `buildIntegrationSnippets`.

- [ ] **Step 5: Verifikasi build multi-page**

Run: `npm run build`  
Expected: `tsc && vite build` PASS; `dist/index.html` dan `dist/sprite-tool.html` keduanya tercipta.

- [ ] **Step 6: Commit Task 4**

Run: `git add vite.config.ts sprite-tool.html src/tools/spriteAssembler.css src/tools/spriteAssembler.ts` lalu `git commit -m "feat: tambah halaman alat perakit sprite (/sprite-tool.html)"`.

---

### Task 5: Script Test, Dokumentasi `README.md`, & Verifikasi Akhir

**Files:**
- Modify: `package.json:6-11`
- Modify: `README.md:1-54`

**Interfaces:**
- Consumes: seluruh modul dari Task 1–4.
- Produces: script `npm test` di `package.json` dan dokumentasi lengkap di `README.md`.

- [ ] **Step 1: Tambahkan script `"test": "node --test tests/*.test.ts"` di `package.json`**

Pastikan script lama (`dev`, `build`, `preview`, `validate`) tidak berubah.

- [ ] **Step 2: Perbarui `README.md`**

Perbarui bagian:
- **Struktur Folder**: dokumentasikan `sprite-tool.html`, `vite.config.ts`, `src/systems/qaDebug.ts`, `src/tools/`, dan `tests/`.
- **Perintah Terminal**: tambahkan `npm test`.
- **QA Debug Mode (`?qa=1`)**: jelaskan panel overlay (`F9`), 4 tab (Validasi, State & Ending, Alur & Scene, Alat), serta `window.__GBL_DEBUG__`.
- **Alat Perakit Sprite (`/sprite-tool.html`)**: jelaskan cara membuka halaman, merakit frame, export PNG + JSON Atlas ke `public/assets/sprites/`, dan menyalin snippet ke `loader.ts`.

- [ ] **Step 3: Jalankan verifikasi penuh**

Run:
1. `npm test`
2. `npm run validate`
3. `npm run build`

Expected: Semua perintah keluar dengan kode 0 tanpa error maupun warning yang gagal.

- [ ] **Step 4: Uji live di browser (dev server)**

Verifikasi 3 halaman secara nyata di browser:
1. `http://localhost:5173/` → gim utama tampil bersih, tidak ada `#gbl-qa-root`.
2. `http://localhost:5173/?qa=1` → badge/drawer QA muncul, tab Validasi menampilkan status VALID, ubah indikator & cek simulasi ending aktif, tombol buka Alat Perakit Sprite mengarah ke `/sprite-tool.html`.
3. `http://localhost:5173/sprite-tool.html` → klik Muat Frame Contoh (4 Frame), preview animasi & spritesheet tampil, ubah pengaturan, dan verifikasi tombol export aktif.

- [ ] **Step 5: Commit akhir di branch `salma`**

Run: `git add package.json README.md` lalu `git commit -m "docs: perbarui readme dan tambah script test"`.
