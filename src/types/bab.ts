import type { FlagMap, SyaratKondisi } from './game.ts';

/** Perubahan nilai indikator atau flag setelah berinteraksi / memilih. */
export interface EfekPerubahan {
  indikator?: Record<string, number>;
  flag?: FlagMap;
}

/** Posisi objek atau karakter pada kanvas logika 1280x720. */
export interface PosisiKanvas {
  x: number;
  y: number;
}

/** Satu objek interaktif di dalam bab. */
export interface ObjekBab {
  id: string;
  nama: string;
  teks: string;
  wajib: boolean;
  sekali: boolean;
  efek: EfekPerubahan;
  posisi?: PosisiKanvas;
  lanjutKe?: string;
  aset?: string;
}

/** Satu opsi pilihan pada keputusan di akhir/tengah bab. */
export interface PilihanKeputusan {
  id: string;
  label?: string;
  teks: string;
  reaksi: string;
  mood?: 'netral' | 'senang' | 'cemas' | 'sedih';
  efek: EfekPerubahan;
  syaratTerkunci?: SyaratKondisi;
  alasanTerkunci?: string;
  lanjutKe?: string;
}

/** Satu keputusan yang tepat memiliki tiga pilihan. */
export interface KeputusanBab {
  id: string;
  pertanyaan?: string;
  pembicara?: string;
  modeHp?: boolean;
  pesanPembuka?: string;
  pilihan: [PilihanKeputusan, PilihanKeputusan, PilihanKeputusan];
  lanjutKe?: string;
}

/** Struktur utama file src/data/babN.json (misalnya bab1.json). */
export interface BabData {
  id: string;
  nomor?: number;
  waktu?: string;
  lokasi?: string;
  judul?: string;
  latar?: string;
  tema?: 'kamar' | 'kelas' | 'publik' | 'ulangan';
  posisiAwalNaomi?: PosisiKanvas;
  audio?: {
    bgm?: string;
    sfxNotif?: string;
    sfxPilih?: string;
    sfxKunci?: string;
    sfxKhusus?: string;
  };
  objek: ObjekBab[];
  keputusan: KeputusanBab;
  lanjutKe?: string;
  aset?: Record<string, string>;
}
