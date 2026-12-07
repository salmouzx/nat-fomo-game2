import type { FlagMap, SyaratKondisi } from './game';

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
  efek: EfekPerubahan;
}

/** Satu opsi pilihan pada keputusan di akhir/tengah bab. */
export interface PilihanKeputusan {
  id: string;
  teks: string;
  reaksi: string;
  efek: EfekPerubahan;
  syaratTerkunci?: SyaratKondisi;
}

/** Satu keputusan yang tepat memiliki tiga pilihan. */
export interface KeputusanBab {
  id: string;
  pilihan: [PilihanKeputusan, PilihanKeputusan, PilihanKeputusan];
}

/** Struktur utama file src/data/babN.json (misalnya bab1.json). */
export interface BabData {
  id: string;
  objek: ObjekBab[];
  keputusan: KeputusanBab;
}
