import type { EfekPerubahan } from './bab.ts';

/** Aturan perhitungan skor untuk mekanik pendukung. */
export interface AturanSkor {
  benar: number;
  salah: number;
  bonusCepat?: number;
  batasLulus: number;
}

/** Kategori/wadah tujuan pada mekanik sortir atau anggaran. */
export interface KategoriMekanik {
  id: string;
  label: string;
  sublabel?: string;
  warna?: string;
}

/** Konfigurasi saldo untuk mekanik anggaran. */
export interface SaldoMekanikConfig {
  awal: number;
  flagPengurang?: string;
  awalJikaFlag?: number;
  alasanPengurang?: string;
}

/** Aturan efek indikator akhir mekanik berdasarkan jumlah benar. */
export interface EfekHasilMekanik {
  minBenar: number;
  maxBenar: number;
  harusSaldoTidakMinus?: boolean;
  efek: EfekPerubahan;
  pesan: string;
}

/** Satu item/soal di dalam mekanik pendukung (misalnya m1.json). */
export interface MekanikItem {
  id: string;
  pengirim?: string;
  pertanyaan: string;
  harga?: number;
  opsi: string[];
  jawabanBenar: number | string;
  penjelasan?: string;
  efekBenar?: EfekPerubahan;
  efekSalah?: EfekPerubahan;
  aset?: string;
}

/** Struktur utama file mekanik pendukung (misalnya src/data/m1.json). */
export interface MekanikData {
  id: string;
  tipe?: 'triage' | 'budget';
  judul: string;
  teks: string;
  durasi: number;
  kategori?: KategoriMekanik[];
  saldo?: SaldoMekanikConfig;
  efekHasil?: EfekHasilMekanik[];
  aturanSkor: AturanSkor;
  hint: string[];
  item: MekanikItem[];
  audio?: {
    sfxNotif?: string;
    sfxBenar?: string;
    sfxSalah?: string;
    sfxKoin?: string;
    sfxSimpan?: string;
  };
  lanjutKe?: string;
  aset?: Record<string, string>;
}
