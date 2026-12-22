import type {
  BabData,
  EfekPerubahan,
  GameData,
  MekanikData,
  SyaratKondisi,
  ValidateGameDataInput,
  ValidateGameDataOptions,
  ValidationIssue,
  ValidationResult,
} from '../types/index.ts';

const MIN_INDIKATOR = 0;
const MAX_INDIKATOR = 5;
const ASSET_FIELD_KEYS = new Set([
  'aset',
  'latar',
  'gambar',
  'audio',
  'musik',
  'sfx',
  'ikon',
  'sprite',
]);

interface IdEntry {
  id: string;
  lokasi: string;
}

interface LanjutKeEntry {
  target: string;
  lokasi: string;
}

interface AssetEntry {
  rawPath: string;
  normalizedPath: string;
  lokasi: string;
}

interface Interval {
  min: number;
  max: number;
}

function collectAllIds(
  game: GameData,
  babList: BabData[],
  mekanikList: MekanikData[],
): IdEntry[] {
  const entries: IdEntry[] = [];

  for (const ind of game.indikator) {
    entries.push({ id: ind.id, lokasi: `game.indikator.${ind.id}` });
  }
  for (const end of game.ending) {
    entries.push({ id: end.id, lokasi: `game.ending.${end.id}` });
  }
  for (const deb of game.debrief) {
    entries.push({ id: deb.id, lokasi: `game.debrief.${deb.id}` });
  }

  for (const bab of babList) {
    entries.push({ id: bab.id, lokasi: `bab.${bab.id}` });
    for (const obj of bab.objek) {
      entries.push({ id: obj.id, lokasi: `bab.${bab.id}.objek.${obj.id}` });
    }
    entries.push({
      id: bab.keputusan.id,
      lokasi: `bab.${bab.id}.keputusan.${bab.keputusan.id}`,
    });
    for (const pil of bab.keputusan.pilihan) {
      entries.push({
        id: pil.id,
        lokasi: `bab.${bab.id}.keputusan.pilihan.${pil.id}`,
      });
    }
  }

  for (const mek of mekanikList) {
    entries.push({ id: mek.id, lokasi: `mekanik.${mek.id}` });
    for (const item of mek.item) {
      entries.push({
        id: item.id,
        lokasi: `mekanik.${mek.id}.item.${item.id}`,
      });
    }
  }

  return entries;
}

function checkDuplicateIds(entries: IdEntry[], errors: ValidationIssue[]): void {
  const seen = new Map<string, string>();
  for (const entry of entries) {
    if (!entry.id || entry.id.trim() === '') {
      errors.push({
        kategori: 'SCHEMA',
        pesan: `ID kosong ditemukan pada ${entry.lokasi}`,
        lokasi: entry.lokasi,
      });
      continue;
    }
    const firstLocation = seen.get(entry.id);
    if (firstLocation) {
      errors.push({
        kategori: 'DUPLICATE_ID',
        pesan: `ID ganda "${entry.id}" ditemukan di ${entry.lokasi} (sebelumnya di ${firstLocation})`,
        lokasi: entry.lokasi,
      });
    } else {
      seen.set(entry.id, entry.lokasi);
    }
  }
}

function checkDebriefReferences(game: GameData, errors: ValidationIssue[]): void {
  const debriefIds = new Set(game.debrief.map((d) => d.id));
  for (const ending of game.ending) {
    if (!debriefIds.has(ending.debriefId)) {
      errors.push({
        kategori: 'INVALID_LANJUT_KE',
        pesan: `Ending "${ending.id}" merujuk ke debriefId "${ending.debriefId}" yang tidak ada di game.debrief`,
        lokasi: `game.ending.${ending.id}.debriefId`,
      });
    }
  }
}

function collectLanjutKeEntries(
  babList: BabData[],
  mekanikList: MekanikData[],
): LanjutKeEntry[] {
  const entries: LanjutKeEntry[] = [];

  for (const bab of babList) {
    if (bab.lanjutKe !== undefined) {
      entries.push({ target: bab.lanjutKe, lokasi: `bab.${bab.id}.lanjutKe` });
    }
    for (const obj of bab.objek) {
      if (obj.lanjutKe !== undefined) {
        entries.push({
          target: obj.lanjutKe,
          lokasi: `bab.${bab.id}.objek.${obj.id}.lanjutKe`,
        });
      }
    }
    if (bab.keputusan.lanjutKe !== undefined) {
      entries.push({
        target: bab.keputusan.lanjutKe,
        lokasi: `bab.${bab.id}.keputusan.${bab.keputusan.id}.lanjutKe`,
      });
    }
    for (const pil of bab.keputusan.pilihan) {
      if (pil.lanjutKe !== undefined) {
        entries.push({
          target: pil.lanjutKe,
          lokasi: `bab.${bab.id}.keputusan.pilihan.${pil.id}.lanjutKe`,
        });
      }
    }
  }

  for (const mek of mekanikList) {
    if (mek.lanjutKe !== undefined) {
      entries.push({
        target: mek.lanjutKe,
        lokasi: `mekanik.${mek.id}.lanjutKe`,
      });
    }
  }

  return entries;
}

function checkLanjutKeTargets(
  game: GameData,
  babList: BabData[],
  mekanikList: MekanikData[],
  errors: ValidationIssue[],
): number {
  const validTargets = new Set<string>(['ending']);
  for (const bab of babList) {
    validTargets.add(bab.id);
    validTargets.add(bab.keputusan.id);
  }
  for (const mek of mekanikList) {
    validTargets.add(mek.id);
  }
  for (const end of game.ending) {
    validTargets.add(end.id);
  }

  const entries = collectLanjutKeEntries(babList, mekanikList);
  for (const entry of entries) {
    if (!entry.target || !validTargets.has(entry.target)) {
      errors.push({
        kategori: 'INVALID_LANJUT_KE',
        pesan: `Tujuan lanjutKe "${entry.target}" tidak valid atau tidak ditemukan`,
        lokasi: entry.lokasi,
      });
    }
  }

  return entries.length;
}

function clampIndikator(value: number, bounds: Interval): number {
  return Math.max(bounds.min, Math.min(bounds.max, value));
}

function isUnconditionalSyarat(syarat: SyaratKondisi): boolean {
  const hasIndikator =
    syarat.indikator !== undefined && Object.keys(syarat.indikator).length > 0;
  const hasFlag =
    syarat.flag !== undefined && Object.keys(syarat.flag).length > 0;
  const hasMinimal = syarat.minimalIndikator !== undefined;
  return !hasIndikator && !hasFlag && !hasMinimal;
}

function collectAllEfek(
  babList: BabData[],
  mekanikList: MekanikData[],
): EfekPerubahan[] {
  const efekList: EfekPerubahan[] = [];
  for (const bab of babList) {
    for (const obj of bab.objek) {
      efekList.push(obj.efek);
    }
    for (const pil of bab.keputusan.pilihan) {
      efekList.push(pil.efek);
    }
  }
  for (const mek of mekanikList) {
    for (const item of mek.item) {
      if (item.efekBenar) efekList.push(item.efekBenar);
      if (item.efekSalah) efekList.push(item.efekSalah);
    }
  }
  return efekList;
}

function validateSyaratKondisi(
  syarat: SyaratKondisi,
  lokasi: string,
  indikatorBounds: Map<string, Interval>,
  reachableRanges: Map<string, Interval>,
  reachableFlags: Map<string, Set<boolean>>,
  checkReachability: boolean,
  errors: ValidationIssue[],
): void {
  if (syarat.indikator) {
    for (const [indId, rentang] of Object.entries(syarat.indikator)) {
      const bounds = indikatorBounds.get(indId);
      if (!bounds) {
        errors.push({
          kategori: 'UNREACHABLE_FLOW',
          pesan: `Syarat merujuk indikator "${indId}" yang tidak terdaftar di game.json`,
          lokasi: `${lokasi}.indikator.${indId}`,
        });
        continue;
      }

      const reqMin = rentang.min ?? MIN_INDIKATOR;
      const reqMax = rentang.max ?? MAX_INDIKATOR;

      if (
        reqMin < MIN_INDIKATOR ||
        reqMax > MAX_INDIKATOR ||
        reqMin > reqMax
      ) {
        errors.push({
          kategori: 'UNREACHABLE_FLOW',
          pesan: `Rentang syarat indikator "${indId}" (${reqMin}..${reqMax}) tidak valid di luar rentang 0–5`,
          lokasi: `${lokasi}.indikator.${indId}`,
        });
        continue;
      }

      if (reqMax < bounds.min || reqMin > bounds.max) {
        errors.push({
          kategori: 'UNREACHABLE_FLOW',
          pesan: `Syarat indikator "${indId}" (${reqMin}..${reqMax}) di luar batas konfigurasi (${bounds.min}..${bounds.max})`,
          lokasi: `${lokasi}.indikator.${indId}`,
        });
        continue;
      }

      if (checkReachability) {
        const reachable = reachableRanges.get(indId);
        if (reachable && (reqMax < reachable.min || reqMin > reachable.max)) {
          errors.push({
            kategori: 'UNREACHABLE_FLOW',
            pesan: `Alur/ending mustahil dicapai: indikator "${indId}" butuh ${reqMin}..${reqMax}, tetapi rentang yang bisa dicapai hanya ${reachable.min}..${reachable.max}`,
            lokasi: `${lokasi}.indikator.${indId}`,
          });
        }
      }
    }
  }

  if (checkReachability && syarat.flag) {
    for (const [flagId, expected] of Object.entries(syarat.flag)) {
      const possibleValues = reachableFlags.get(flagId);
      if (!possibleValues || !possibleValues.has(expected)) {
        errors.push({
          kategori: 'UNREACHABLE_FLOW',
          pesan: `Alur/ending mustahil dicapai: flag "${flagId}" harus bernilai ${String(expected)}, tetapi tidak ada aksi yang menghasilkan nilai tersebut`,
          lokasi: `${lokasi}.flag.${flagId}`,
        });
      }
    }
  }
}

function checkReachableFlowsAndEndings(
  game: GameData,
  babList: BabData[],
  mekanikList: MekanikData[],
  errors: ValidationIssue[],
): void {
  const indikatorBounds = new Map<string, Interval>();
  const reachableRanges = new Map<string, Interval>();

  for (const ind of game.indikator) {
    const minBound = ind.min ?? MIN_INDIKATOR;
    const maxBound = ind.max ?? MAX_INDIKATOR;

    if (
      minBound < MIN_INDIKATOR ||
      maxBound > MAX_INDIKATOR ||
      minBound > maxBound
    ) {
      errors.push({
        kategori: 'UNREACHABLE_FLOW',
        pesan: `Batas indikator "${ind.id}" (${minBound}..${maxBound}) tidak valid untuk rentang 0–5`,
        lokasi: `game.indikator.${ind.id}`,
      });
    }

    if (ind.nilaiAwal < minBound || ind.nilaiAwal > maxBound) {
      errors.push({
        kategori: 'UNREACHABLE_FLOW',
        pesan: `nilaiAwal indikator "${ind.id}" (${ind.nilaiAwal}) berada di luar batas ${minBound}..${maxBound}`,
        lokasi: `game.indikator.${ind.id}.nilaiAwal`,
      });
    }

    const bounds = { min: minBound, max: maxBound };
    indikatorBounds.set(ind.id, bounds);
    reachableRanges.set(ind.id, {
      min: clampIndikator(ind.nilaiAwal, bounds),
      max: clampIndikator(ind.nilaiAwal, bounds),
    });
  }

  const reachableFlags = new Map<string, Set<boolean>>();
  for (const [flagId, initialVal] of Object.entries(game.flag)) {
    reachableFlags.set(flagId, new Set([initialVal]));
  }

  const allEfek = collectAllEfek(babList, mekanikList);
  for (const efek of allEfek) {
    if (efek.indikator) {
      for (const [indId, delta] of Object.entries(efek.indikator)) {
        const bounds = indikatorBounds.get(indId);
        const current = reachableRanges.get(indId);
        if (!bounds || !current) {
          errors.push({
            kategori: 'UNREACHABLE_FLOW',
            pesan: `Efek mengubah indikator "${indId}" yang tidak terdaftar di game.json`,
            lokasi: `efek.indikator.${indId}`,
          });
          continue;
        }
        if (delta < 0) {
          current.min = clampIndikator(current.min + delta, bounds);
        } else if (delta > 0) {
          current.max = clampIndikator(current.max + delta, bounds);
        }
      }
    }

    if (efek.flag) {
      for (const [flagId, val] of Object.entries(efek.flag)) {
        let set = reachableFlags.get(flagId);
        if (!set) {
          set = new Set<boolean>();
          reachableFlags.set(flagId, set);
        }
        set.add(val);
      }
    }
  }

  // Cek syarat pada setiap pilihan keputusan di bab
  for (const bab of babList) {
    for (const pil of bab.keputusan.pilihan) {
      if (pil.syaratTerkunci) {
        validateSyaratKondisi(
          pil.syaratTerkunci,
          `bab.${bab.id}.keputusan.pilihan.${pil.id}.syaratTerkunci`,
          indikatorBounds,
          reachableRanges,
          reachableFlags,
          false,
          errors,
        );
      }
    }
  }

  // Cek syarat & urutan ending dari atas ke bawah
  let unconditionalSeenAt: string | null = null;
  for (const ending of game.ending) {
    if (unconditionalSeenAt !== null) {
      errors.push({
        kategori: 'UNREACHABLE_FLOW',
        pesan: `Ending "${ending.id}" mustahil dicapai karena tertutup oleh ending "${unconditionalSeenAt}" di atasnya yang tanpa syarat`,
        lokasi: `game.ending.${ending.id}`,
      });
    }

    validateSyaratKondisi(
      ending.syarat,
      `game.ending.${ending.id}.syarat`,
      indikatorBounds,
      reachableRanges,
      reachableFlags,
      true,
      errors,
    );

    if (unconditionalSeenAt === null && isUnconditionalSyarat(ending.syarat)) {
      unconditionalSeenAt = ending.id;
    }
  }
}

function normalizeAssetPath(rawPath: string): string {
  return rawPath
    .replaceAll('\\', '/')
    .replace(/^\/+/, '')
    .replace(/^public\//, '')
    .replace(/^assets\//, '');
}

function extractAssetEntries(
  value: unknown,
  lokasi: string,
  results: AssetEntry[],
): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      extractAssetEntries(item, `${lokasi}[${index}]`, results);
    });
    return;
  }

  if (value !== null && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      const childLocation = `${lokasi}.${key}`;
      if (ASSET_FIELD_KEYS.has(key)) {
        if (typeof child === 'string' && child.trim() !== '') {
          results.push({
            rawPath: child,
            normalizedPath: normalizeAssetPath(child),
            lokasi: childLocation,
          });
        } else if (Array.isArray(child)) {
          child.forEach((entry, idx) => {
            if (typeof entry === 'string' && entry.trim() !== '') {
              results.push({
                rawPath: entry,
                normalizedPath: normalizeAssetPath(entry),
                lokasi: `${childLocation}[${idx}]`,
              });
            }
          });
        } else if (child !== null && typeof child === 'object') {
          for (const [subKey, subVal] of Object.entries(child)) {
            if (typeof subVal === 'string' && subVal.trim() !== '') {
              results.push({
                rawPath: subVal,
                normalizedPath: normalizeAssetPath(subVal),
                lokasi: `${childLocation}.${subKey}`,
              });
            }
          }
        }
      } else {
        extractAssetEntries(child, childLocation, results);
      }
    }
  }
}

function checkAssets(
  game: GameData,
  babList: BabData[],
  mekanikList: MekanikData[],
  options: ValidateGameDataOptions | undefined,
  errors: ValidationIssue[],
  warnings: ValidationIssue[],
): { totalAset: number; asetDicek: boolean } {
  const assets: AssetEntry[] = [];
  extractAssetEntries(game, 'game', assets);
  for (const bab of babList) {
    extractAssetEntries(bab, `bab.${bab.id}`, assets);
  }
  for (const mek of mekanikList) {
    extractAssetEntries(mek, `mekanik.${mek.id}`, assets);
  }

  const checkAssetExists = options?.checkAssetExists;
  if (!checkAssetExists) {
    if (assets.length > 0) {
      warnings.push({
        kategori: 'MISSING_ASSET',
        pesan: `${assets.length} referensi aset ditemukan, namun pengecekan file system public/assets/ hanya aktif pada mode CLI/Node`,
      });
    }
    return { totalAset: assets.length, asetDicek: false };
  }

  for (const asset of assets) {
    if (!checkAssetExists(asset.normalizedPath)) {
      errors.push({
        kategori: 'MISSING_ASSET',
        pesan: `File aset "${asset.rawPath}" tidak ditemukan di public/assets/${asset.normalizedPath}`,
        lokasi: asset.lokasi,
      });
    }
  }

  return { totalAset: assets.length, asetDicek: true };
}

/**
 * Memvalidasi seluruh data JSON Track A (game, bab, mekanik) terhadap:
 * 1. Tidak ada ID ganda
 * 2. Semua tujuan lanjutKe valid (serta referensi debriefId)
 * 3. Tidak ada alur/ending yang mustahil dicapai dari rentang indikator 0–5
 * 4. Keberadaan semua file aset di public/assets/ (jika checkAssetExists diberikan)
 */
export function validateGameData(
  input: ValidateGameDataInput,
  options?: ValidateGameDataOptions,
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const { game, bab, mekanik } = input;

  const idEntries = collectAllIds(game, bab, mekanik);
  checkDuplicateIds(idEntries, errors);
  checkDebriefReferences(game, errors);

  const totalLanjutKe = checkLanjutKeTargets(game, bab, mekanik, errors);
  checkReachableFlowsAndEndings(game, bab, mekanik, errors);

  const { totalAset, asetDicek } = checkAssets(
    game,
    bab,
    mekanik,
    options,
    errors,
    warnings,
  );

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    ringkasan: {
      totalId: idEntries.length,
      totalLanjutKe,
      totalEnding: game.ending.length,
      totalAset,
      asetDicek,
    },
  };
}
