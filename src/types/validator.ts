import type { BabData } from './bab.ts';
import type { GameData } from './game.ts';
import type { MekanikData } from './mekanik.ts';
import type { GameStateStore, PosisiAlur } from './state.ts';

export type ValidationCategory =
  | 'DUPLICATE_ID'
  | 'INVALID_LANJUT_KE'
  | 'UNREACHABLE_FLOW'
  | 'MISSING_ASSET'
  | 'SCHEMA';

export interface ValidationIssue {
  kategori: ValidationCategory;
  pesan: string;
  lokasi?: string;
}

export interface ValidationSummary {
  totalId: number;
  totalLanjutKe: number;
  totalEnding: number;
  totalAset: number;
  asetDicek: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  ringkasan: ValidationSummary;
}

export interface ValidateGameDataInput {
  game: GameData;
  bab: BabData[];
  mekanik: MekanikData[];
}

export interface ValidateGameDataOptions {
  /** Callback untuk mengecek keberadaan file aset relatif terhadap public/assets/. */
  checkAssetExists?: (relativeAssetPath: string) => boolean;
}

export interface QaJumpPayload {
  tipe: PosisiAlur['tipe'];
  id: string;
  data?: unknown;
}

export interface QaDebugController {
  bukaPanel(): void;
  tutupPanel(): void;
  togglePanel(): void;
  lompatKe(tipe: PosisiAlur['tipe'], id: string): string;
  validasiUlang(): ValidationResult;
}

export interface GblDebugState {
  qaMode: boolean;
  data: {
    game: GameData;
    bab: Record<string, BabData>;
    mekanik: Record<string, MekanikData>;
  };
  validasi: ValidationResult;
  waktuValidasi: string;
  state?: GameStateStore;
  qa?: QaDebugController;
}

declare global {
  interface Window {
    __GBL_DEBUG__?: GblDebugState;
  }
}
