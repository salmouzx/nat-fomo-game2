# NAT-FOMO — Gim 2 (Track A)

**Naomi's Attention Training to Fight FOMO** — gim edukasi petualangan naratif 2D berbasis **Vite**, **TypeScript**, dan **Phaser 3.90** yang dibangun dari repo starter `gbl-starter-a`.

## Alur Gim

1. **Menu Utama** (`MainMenuScene`) — Mulai, Lanjutkan (`localStorage`), Cara Bermain, Galeri Ending, Pengaturan suara.
2. **Pembuka Komik 3 Panel** (`ComicIntroScene`) — `op_01` sampai `op_03` dengan tombol Lewati.
3. **Bab 1: Rumah** (`bab1.json`) — Eksplorasi kamar Naomi, wajib periksa meja belajar & HP, keputusan di simulasi HP (chat Mika). Pilihan C terkunci jika `attention < 3`.
4. **Mekanik 1: Notification Triage** (`m1.json`) — Timer 60 detik, pilah 5 notifikasi ke *Buka sekarang / Nanti / Abaikan* (drag-and-drop atau klik). Hint muncul setelah 2 salah beruntun.
5. **Bab 2: Sekolah** (`bab2.json`) — Wajib periksa kertas kuis & Kenji. Pilihan C mengaktifkan `flag` `belajar_bareng`.
6. **Bab 3: Ruang publik** (`bab3.json`) — Wajib periksa Sachi & dompet. Pilihan A mengaktifkan `flag` `beli_tas` yang mengurangi saldo awal Mekanik 2 menjadi Rp50.000.
7. **Mekanik 2: Smart Budget Planner** (`m2.json`) — Timer 90 detik, susun 5 item ke *Kebutuhan / Keinginan / Tabungan* lalu Simpan anggaran.
8. **Bab 4: Sekolah — Hari ulangan** (`bab4.json`) — Wajib periksa meja Naomi & Kenji. Pilihan C terkunci tanpa `belajar_bareng`.
9. **Ending & Debrief** (`EndingScene`) — `end_1` (*Naomi Lebih Seimbang*), `end_2` (*Mulai Mengendalikan FOMO*), atau `end_3` (*Masih Kewalahan karena FOMO*), dilanjutkan layar Debrief (Refleksi, Tanda bahaya, Tips) dan penyimpanan Galeri Ending.

## Struktur Folder

- `src/data/` — Data JSON (`game.json`, `bab1.json`–`bab4.json`, `m1.json`, `m2.json`).
- `src/scenes/` — `BootScene`, `MainMenuScene`, `ComicIntroScene`, `BabScene`, `MekanikScene`, `EndingScene`.
- `src/systems/` — `loader.ts`, `state.ts`, `validator.ts`, `flow.ts`, `storage.ts`, `audio.ts`, `ui.ts`, `qaDebug.ts`, `qaHelpers.ts`.
- `src/types/` — Definisi tipe TypeScript.
- `public/assets/` — Tempat menaruh aset **Final** dari GD (Mochi) dan MP3 audio dari LD (Sylvia).
- `tools/validate.ts` — Validator data CLI.
- `sprite-tool.html` — Alat perakit sprite sheet Phaser 3.

## Perintah Terminal

```bash
# Pasang dependensi
npm install

# Jalankan server pengembangan lokal
npm run dev

# Jalankan unit test
npm test

# Validasi semua data JSON (ID ganda, lanjutKe, ketercapaian ending, aset)
npm run validate

# Cek tipe TypeScript & build produksi (untuk Vercel)
npm run build
```

## QA Debug Mode (`?qa=1`)

Buka URL gim dengan tambahan `?qa=1` (contoh: `http://localhost:5173/?qa=1`) untuk:
- Melihat hasil validator data otomatis.
- Lompat langsung ke bab (`bab_1`–`bab_4`), mekanik (`m1`, `m2`), atau ending (`end_1`–`end_3`).
- Mengubah nilai 5 indikator (`attention`, `academic`, `finance`, `wellbeing`, `social`) dan flag (`belajar_bareng`, `beli_tas`).
- Menampilkan badge ID storyboard di setiap layar.

## Integrasi Aset Final (GD & LD)

Versi ini menggunakan placeholder 2D yang bersih (tanpa duplikasi tokoh di latar) agar seluruh alur bisa dimainkan dan diuji lebih dulu. Setelah aset **Final** siap dari Mochi & Sylvia, simpan ke `public/assets/` dengan nama file asli:
- Latar kosong: `g2_bg_kamar.webp`, `g2_bg_kelas.webp`, `g2_bg_ruang_publik.webp`, `g2_bg_kelas_ulangan.webp`, `g2_bg_menu.webp`.
- Komik pembuka: `g2_comic_op_01.webp` s.d. `g2_comic_op_03.webp`.
- Ending: `g2_end_seimbang.webp`, `g2_end_mulai.webp`, `g2_end_kewalahan.webp`.
- Karakter & sprite: `g2_char_[naomi|kenji|mika|sachi]_[netral|senang|cemas|sedih].png`, `g2_sprite_naomi_walk_01.png` s.d. `_04.png`.
- Audio: `g2_bgm_[menu|rumah|sekolah|ruang_publik].mp3` dan `g2_sfx_*.mp3`.

## Deploy

Repo ini siap dihubungkan langsung ke **Vercel** (Framework Preset: Vite, Build Command: `npm run build`, Output Directory: `dist`).
