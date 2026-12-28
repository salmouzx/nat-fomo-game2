# NAT-FOMO (Gim 2 Track A)

Naomi's Attention Training to Fight FOMO. Gim edukasi petualangan naratif 2D berbasis Vite, TypeScript, dan Phaser 3.90 (dibangun dari starter `gbl-starter-a`).

## Alur Gim

1. **Menu Utama** (`MainMenuScene`): Mulai, Cara Bermain, Pengaturan.
2. **Pembuka Komik 3 Panel** (`ComicIntroScene`): `op_01` sampai `op_03` dengan tombol Lewati.
3. **Bab 1: Rumah** (`bab1.json`): periksa meja belajar & HP, keputusan di simulasi HP (chat Mika). Pilihan C terkunci jika `attention < 3`.
4. **Mekanik 1: Notification Triage** (`m1.json`): timer 60 detik, pilah 5 notifikasi ke Buka sekarang / Nanti / Abaikan.
5. **Bab 2: Sekolah** (`bab2.json`): periksa kertas kuis & Kenji. Pilihan C mengaktifkan flag `belajar_bareng`.
6. **Bab 3: Ruang publik** (`bab3.json`): periksa Sachi & dompet. Pilihan A mengaktifkan flag `beli_tas` yang mengurangi saldo awal Mekanik 2 menjadi Rp50.000.
7. **Mekanik 2: Smart Budget Planner** (`m2.json`): timer 90 detik, susun 5 item ke Kebutuhan / Keinginan / Tabungan lalu Simpan anggaran.
8. **Bab 4: Sekolah (Hari ulangan)** (`bab4.json`): periksa meja Naomi & Kenji. Pilihan C terkunci tanpa `belajar_bareng`.
9. **Ending & Debrief** (`EndingScene`): `end_1` (Naomi Lebih Seimbang), `end_2` (Mulai Mengendalikan FOMO), atau `end_3` (Masih Kewalahan karena FOMO), lanjut ke Debrief (Refleksi, Tanda bahaya, Tips).

## Struktur Folder

- `src/data/`: data JSON (`game.json`, `bab1.json` sampai `bab4.json`, `m1.json`, `m2.json`).
- `src/scenes/`: `BootScene`, `MainMenuScene`, `ComicIntroScene`, `BabScene`, `MekanikScene`, `EndingScene`.
- `src/systems/`: `loader.ts`, `state.ts`, `validator.ts`, `flow.ts`, `storage.ts`, `audio.ts`, `ui.ts`, `qaDebug.ts`, `qaHelpers.ts`.
- `src/types/`: definisi tipe TypeScript.
- `public/assets/`: aset gambar Figma (`public/assets/figma/`) dan audio MP3 dari LD.
- `tools/validate.ts`: validator data CLI.
- `sprite-tool.html`: alat perakit sprite sheet Phaser 3.

## Perintah Terminal

```bash
# Pasang dependensi
npm install

# Jalankan server lokal
npm run dev

# Jalankan unit test
npm test

# Validasi semua data JSON
npm run validate

# Cek TypeScript & build produksi (Vercel)
npm run build
```

## QA Debug Mode (`?qa=1`)

Tambahkan `?qa=1` di URL (contoh: `http://localhost:5173/?qa=1`) untuk:
- Melihat hasil validator data.
- Lompat ke bab (`bab_1` sampai `bab_4`), mekanik (`m1`, `m2`), atau ending (`end_1` sampai `end_3`).
- Mengubah nilai 5 indikator dan flag (`belajar_bareng`, `beli_tas`).
- Menampilkan badge ID storyboard di layar.

## Deploy

Hubungkan repo ke Vercel dengan preset Vite, build command `npm run build`, dan output directory `dist`.

- **URL Gim (Vercel):** _menyusul setelah deploy_
- **Peta Fitur (Google Sheets):** _menyusul setelah link dibagikan_

## Daftar Berkas Audio dari LD (`public/assets/audio/`)

Menunggu berkas MP3 bebas royalti dari LD (SFX maks 100 KB, BGM loop maks 1 MB):
- **BGM (4):** `g2_bgm_menu.mp3`, `g2_bgm_rumah.mp3`, `g2_bgm_sekolah.mp3`, `g2_bgm_ruang_publik.mp3`
- **SFX (12):** `g2_sfx_klik.mp3`, `g2_sfx_naik.mp3`, `g2_sfx_turun.mp3`, `g2_sfx_notif.mp3`, `g2_sfx_pilih.mp3`, `g2_sfx_kunci.mp3`, `g2_sfx_benar.mp3`, `g2_sfx_salah.mp3`, `g2_sfx_kasir.mp3`, `g2_sfx_koin.mp3`, `g2_sfx_simpan.mp3`, `g2_sfx_bel.mp3`
