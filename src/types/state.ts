import type { EfekPerubahan } from './bab.ts';
import type {
  DebriefConfig,
  EndingConfig,
  FlagMap,
  GameData,
  SyaratKondisi,
} from './game.ts';

/** Jenis lokasi alur aktif di dalam gim Track A. */
export type TipePosisiAlur = 'menu' | 'bab' | 'mekanik' | 'ending';

/** Posisi alur aktif pemain atau QA. */
export interface PosisiAlur {
  tipe: TipePosisiAlur;
  id: string;
}

/** Catatan perubahan state untuk pelacakan QA/debug. */
export interface CatatanRiwayatState {
  waktu: string;
  sumber: string;
  detail: string;
}

/** Salinan status gim saat ini yang aman dibaca UI maupun QA. */
export interface GameStateSnapshot {
  indikator: Record<string, number>;
  flag: FlagMap;
  posisi: PosisiAlur;
  riwayat: CatatanRiwayatState[];
}

/** Hasil evaluasi ending berdasarkan urutan aturan di game.json. */
export interface EvaluasiEndingResult {
  ending: EndingConfig;
  debrief: DebriefConfig | null;
}

/** Callback subscriber saat state gim berubah. */
export type GameStateListener = (snapshot: GameStateSnapshot) => void;

/** Kontrak penyimpanan dan manipulasi state gim Track A. */
export interface GameStateStore {
  getGameData(): GameData;
  getSnapshot(): GameStateSnapshot;
  setIndikator(id: string, nilai: number, sumber?: string): boolean;
  ubahIndikator(id: string, delta: number, sumber?: string): boolean;
  setFlag(id: string, nilai: boolean, sumber?: string): void;
  hapusFlag(id: string, sumber?: string): boolean;
  terapkanEfek(efek: EfekPerubahan, sumber?: string): void;
  cekSyarat(syarat: SyaratKondisi): boolean;
  evaluasiEnding(): EvaluasiEndingResult | null;
  setPosisi(posisi: PosisiAlur, sumber?: string): void;
  reset(sumber?: string): void;
  subscribe(listener: GameStateListener): () => void;
}
