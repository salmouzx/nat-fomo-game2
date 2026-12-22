export type {
  DebriefConfig,
  EndingConfig,
  FlagMap,
  GameData,
  GameMetaConfig,
  IndikatorConfig,
  MinimalIndikatorSyarat,
  NilaiIndikator,
  PanelKomikConfig,
  RentangIndikator,
  SyaratKondisi,
} from './game.ts';

export type {
  BabData,
  EfekPerubahan,
  KeputusanBab,
  ObjekBab,
  PilihanKeputusan,
  PosisiKanvas,
} from './bab.ts';

export type {
  AturanSkor,
  EfekHasilMekanik,
  KategoriMekanik,
  MekanikData,
  MekanikItem,
  SaldoMekanikConfig,
} from './mekanik.ts';

export type {
  GblDebugState,
  QaDebugController,
  QaJumpPayload,
  ValidateGameDataInput,
  ValidateGameDataOptions,
  ValidationCategory,
  ValidationIssue,
  ValidationResult,
  ValidationSummary,
} from './validator.ts';

export type {
  CatatanRiwayatState,
  EvaluasiEndingResult,
  GameStateListener,
  GameStateSnapshot,
  GameStateStore,
  PosisiAlur,
  TipePosisiAlur,
} from './state.ts';
