import type {
  CatatanRiwayatState,
  EfekPerubahan,
  EvaluasiEndingResult,
  FlagMap,
  GameData,
  GameStateListener,
  GameStateSnapshot,
  GameStateStore,
  PosisiAlur,
  SyaratKondisi,
} from '../types/index.ts';

const MIN_INDIKATOR = 0;
const MAX_INDIKATOR = 5;
const MAX_RIWAYAT = 100;

interface IndikatorBounds {
  min: number;
  max: number;
}

function clampNilai(nilai: number, min: number, max: number): number {
  if (!Number.isFinite(nilai)) {
    return min;
  }
  return Math.max(min, Math.min(max, Math.round(nilai)));
}

function buatPosisiAwal(): PosisiAlur {
  return { tipe: 'menu', id: 'MainMenuScene' };
}

/**
 * Membuat instance state manager Track A berdasarkan konfigurasi game.json.
 * Murni TypeScript tanpa ketergantungan DOM/Phaser agar mudah diuji dan dipakai lintas scene.
 */
export function createGameState(gameData: GameData): GameStateStore {
  const boundsMap = new Map<string, IndikatorBounds>();
  for (const ind of gameData.indikator) {
    const min = ind.min ?? MIN_INDIKATOR;
    const max = ind.max ?? MAX_INDIKATOR;
    boundsMap.set(ind.id, { min, max });
  }

  let indikator: Record<string, number> = {};
  let flag: FlagMap = {};
  let posisi: PosisiAlur = buatPosisiAwal();
  let riwayat: CatatanRiwayatState[] = [];
  const listeners = new Set<GameStateListener>();

  function isiNilaiAwal(): void {
    indikator = {};
    for (const ind of gameData.indikator) {
      const bounds = boundsMap.get(ind.id) ?? {
        min: MIN_INDIKATOR,
        max: MAX_INDIKATOR,
      };
      indikator[ind.id] = clampNilai(ind.nilaiAwal, bounds.min, bounds.max);
    }
    flag = { ...gameData.flag };
    posisi = buatPosisiAwal();
    riwayat = [];
  }

  function buatSnapshot(): GameStateSnapshot {
    return {
      indikator: { ...indikator },
      flag: { ...flag },
      posisi: { ...posisi },
      riwayat: riwayat.map((item) => ({ ...item })),
    };
  }

  function catatRiwayat(sumber: string, detail: string): void {
    riwayat.push({
      waktu: new Date().toISOString(),
      sumber,
      detail,
    });
    if (riwayat.length > MAX_RIWAYAT) {
      riwayat = riwayat.slice(riwayat.length - MAX_RIWAYAT);
    }
  }

  function kabariListeners(): void {
    const snapshot = buatSnapshot();
    for (const listener of listeners) {
      listener(snapshot);
    }
  }

  function setIndikatorInternal(
    id: string,
    nilai: number,
    sumber: string,
    emit: boolean,
  ): boolean {
    const bounds = boundsMap.get(id);
    if (!bounds) {
      return false;
    }
    const clamped = clampNilai(nilai, bounds.min, bounds.max);
    const sebelum = indikator[id];
    indikator[id] = clamped;
    catatRiwayat(sumber, `indikator.${id}: ${sebelum} -> ${clamped}`);
    if (emit) {
      kabariListeners();
    }
    return true;
  }

  isiNilaiAwal();

  const store: GameStateStore = {
    getGameData(): GameData {
      return gameData;
    },

    getSnapshot(): GameStateSnapshot {
      return buatSnapshot();
    },

    setIndikator(id: string, nilai: number, sumber = 'system'): boolean {
      return setIndikatorInternal(id, nilai, sumber, true);
    },

    ubahIndikator(id: string, delta: number, sumber = 'system'): boolean {
      if (!(id in indikator)) {
        return false;
      }
      return setIndikatorInternal(id, indikator[id] + delta, sumber, true);
    },

    setFlag(id: string, nilai: boolean, sumber = 'system'): void {
      const bersih = id.trim();
      if (bersih === '') {
        return;
      }
      const sebelum = flag[bersih];
      flag[bersih] = Boolean(nilai);
      catatRiwayat(
        sumber,
        `flag.${bersih}: ${String(sebelum)} -> ${String(flag[bersih])}`,
      );
      kabariListeners();
    },

    hapusFlag(id: string, sumber = 'system'): boolean {
      if (!(id in flag)) {
        return false;
      }
      delete flag[id];
      catatRiwayat(sumber, `flag.${id}: dihapus`);
      kabariListeners();
      return true;
    },

    terapkanEfek(efek: EfekPerubahan, sumber = 'efek'): void {
      let adaPerubahan = false;
      if (efek.indikator) {
        for (const [indId, delta] of Object.entries(efek.indikator)) {
          if (indId in indikator) {
            setIndikatorInternal(indId, indikator[indId] + delta, sumber, false);
            adaPerubahan = true;
          }
        }
      }
      if (efek.flag) {
        for (const [flagId, nilai] of Object.entries(efek.flag)) {
          const bersih = flagId.trim();
          if (bersih !== '') {
            const sebelum = flag[bersih];
            flag[bersih] = Boolean(nilai);
            catatRiwayat(
              sumber,
              `flag.${bersih}: ${String(sebelum)} -> ${String(flag[bersih])}`,
            );
            adaPerubahan = true;
          }
        }
      }
      if (adaPerubahan) {
        kabariListeners();
      }
    },

    cekSyarat(syarat: SyaratKondisi): boolean {
      if (syarat.indikator) {
        for (const [indId, rentang] of Object.entries(syarat.indikator)) {
          if (!(indId in indikator)) {
            return false;
          }
          const nilai = indikator[indId];
          const min = rentang.min ?? MIN_INDIKATOR;
          const max = rentang.max ?? MAX_INDIKATOR;
          if (nilai < min || nilai > max) {
            return false;
          }
        }
      }

      if (syarat.flag) {
        for (const [flagId, expected] of Object.entries(syarat.flag)) {
          if (Boolean(flag[flagId]) !== expected) {
            return false;
          }
        }
      }

      if (syarat.minimalIndikator) {
        const { jumlah, min } = syarat.minimalIndikator;
        let tercapai = 0;
        for (const nilai of Object.values(indikator)) {
          if (nilai >= min) {
            tercapai += 1;
          }
        }
        if (tercapai < jumlah) {
          return false;
        }
      }

      return true;
    },

    evaluasiEnding(): EvaluasiEndingResult | null {
      for (const ending of gameData.ending) {
        if (store.cekSyarat(ending.syarat)) {
          const debrief =
            gameData.debrief.find((item) => item.id === ending.debriefId) ??
            null;
          return { ending, debrief };
        }
      }
      return null;
    },

    setPosisi(posisiBaru: PosisiAlur, sumber = 'navigasi'): void {
      posisi = { ...posisiBaru };
      catatRiwayat(sumber, `posisi: ${posisi.tipe}/${posisi.id}`);
      kabariListeners();
    },

    reset(sumber = 'reset'): void {
      isiNilaiAwal();
      if (sumber !== 'reset') {
        catatRiwayat(sumber, 'state direset');
      }
      kabariListeners();
    },

    subscribe(listener: GameStateListener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };

  return store;
}

let activeState: GameStateStore | null = null;

/**
 * Menginisialisasi state aktif gim Track A.
 * Jika dipanggil tanpa argumen, mengembalikan instance aktif (atau null) tanpa error.
 */
export function initState(gameData?: GameData): GameStateStore | null {
  if (gameData) {
    activeState = createGameState(gameData);
  }
  return activeState;
}

/** Mengambil instance state gim yang sedang aktif. */
export function getGameState(): GameStateStore | null {
  return activeState;
}
