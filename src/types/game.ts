/** Nilai indikator dibatasi pada rentang 0 sampai 5. */
export type NilaiIndikator = 0 | 1 | 2 | 3 | 4 | 5;

/** Definisi satu indikator di dalam game.json. */
export interface IndikatorConfig {
  id: string;
  nama: string;
  nilaiAwal: NilaiIndikator;
  min?: NilaiIndikator;
  max?: NilaiIndikator;
}

/** Peta flag status gim (true/false) berdasarkan id flag. */
export type FlagMap = Record<string, boolean>;

/** Syarat kondisi berdasarkan nilai indikator dan/atau flag. */
export interface SyaratKondisi {
  indikator?: Record<string, { min?: NilaiIndikator; max?: NilaiIndikator }>;
  flag?: FlagMap;
}

/** Aturan satu ending yang dicek berurutan dari atas ke bawah. */
export interface EndingConfig {
  id: string;
  syarat: SyaratKondisi;
  debrief: string;
}

/** Struktur utama file src/data/game.json. */
export interface GameData {
  indikator: IndikatorConfig[];
  flag: FlagMap;
  ending: EndingConfig[];
}
