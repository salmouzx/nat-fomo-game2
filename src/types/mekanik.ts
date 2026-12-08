import type { EfekPerubahan } from './bab.ts';

/** Aturan perhitungan skor untuk mekanik pendukung. */
export interface AturanSkor {
  benar: number;
  salah: number;
  bonusCepat?: number;
  batasLulus: number;
}

/** Satu item/soal di dalam mekanik pendukung (misalnya m1.json). */
export interface MekanikItem {
  id: string;
  pertanyaan: string;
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
  judul: string;
  teks: string;
  durasi: number;
  aturanSkor: AturanSkor;
  hint: string[];
  item: MekanikItem[];
  lanjutKe?: string;
  aset?: Record<string, string>;
}
