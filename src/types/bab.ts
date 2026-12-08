import type { FlagMap, SyaratKondisi } from './game.ts';

/** Perubahan nilai indikator atau flag setelah berinteraksi / memilih. */
export interface EfekPerubahan {
  indikator?: Record<string, number>;
  flag?: FlagMap;
}

/** Satu objek interaktif di dalam bab. */
export interface ObjekBab {
  id: string;
  nama: string;
  teks: string;
  wajib: boolean;
  sekali: boolean;
  efek: EfekPerubahan;
  lanjutKe?: string;
  aset?: string;
}

/** Satu opsi pilihan pada keputusan di akhir/tengah bab. */
export interface PilihanKeputusan {
  id: string;
  teks: string;
  reaksi: string;
  efek: EfekPerubahan;
  syaratTerkunci?: SyaratKondisi;
  alasanTerkunci?: string;
  lanjutKe?: string;
}

/** Satu keputusan yang tepat memiliki tiga pilihan. */
export interface KeputusanBab {
  id: string;
  pilihan: [PilihanKeputusan, PilihanKeputusan, PilihanKeputusan];
  lanjutKe?: string;
}

/** Struktur utama file src/data/babN.json (misalnya bab1.json). */
export interface BabData {
  id: string;
  judul?: string;
  latar?: string;
  objek: ObjekBab[];
  keputusan: KeputusanBab;
  lanjutKe?: string;
  aset?: Record<string, string>;
}
