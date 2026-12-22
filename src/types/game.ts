/** Nilai indikator dibatasi pada rentang 0 sampai 5. */
export type NilaiIndikator = 0 | 1 | 2 | 3 | 4 | 5;

/** Rentang batas minimum dan maksimum nilai indikator. */
export interface RentangIndikator {
  min?: NilaiIndikator;
  max?: NilaiIndikator;
}

/** Definisi satu indikator di dalam game.json. */
export interface IndikatorConfig {
  id: string;
  nama: string;
  nilaiAwal: NilaiIndikator;
  min?: NilaiIndikator;
  max?: NilaiIndikator;
  warna?: string;
}

/** Peta flag status gim (true/false) berdasarkan id flag. */
export type FlagMap = Record<string, boolean>;

/** Syarat jumlah minimal indikator yang mencapai nilai tertentu. */
export interface MinimalIndikatorSyarat {
  jumlah: number;
  min: NilaiIndikator;
}

/** Syarat kondisi berdasarkan nilai indikator dan/atau flag. */
export interface SyaratKondisi {
  indikator?: Record<string, RentangIndikator>;
  flag?: FlagMap;
  minimalIndikator?: MinimalIndikatorSyarat;
}

/** Satu panel komik pembuka. */
export interface PanelKomikConfig {
  id: string;
  judul: string;
  pembicara: string;
  teks: string;
  deskripsiVisual: string;
  aset?: string;
}

/** Aturan satu ending yang dicek berurutan dari atas ke bawah. */
export interface EndingConfig {
  id: string;
  judul: string;
  teks?: string;
  deskripsiVisual?: string;
  syarat: SyaratKondisi;
  debriefId: string;
  aset?: string;
}

/** Konten debrief yang terpisah dari logika penentuan ending. */
export interface DebriefConfig {
  id: string;
  refleksi: string;
  pertanyaanRefleksi?: string[];
  tandaBahaya: string[];
  tips: string[];
  aset?: string;
}

/** Metadata judul dan alur umum gim. */
export interface GameMetaConfig {
  judul: string;
  subjudul: string;
  labelTrack?: string;
  tokohUtama?: string;
  durasi?: string;
  alur?: string[];
  audio?: {
    bgmMenu?: string;
    sfxKlik?: string;
    sfxNaik?: string;
    sfxTurun?: string;
  };
}

/** Struktur utama file src/data/game.json. */
export interface GameData {
  meta?: GameMetaConfig;
  pembuka?: PanelKomikConfig[];
  indikator: IndikatorConfig[];
  flag: FlagMap;
  ending: EndingConfig[];
  debrief: DebriefConfig[];
  aset?: Record<string, string>;
}
