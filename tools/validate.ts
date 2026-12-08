import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateGameData } from '../src/systems/validator.ts';
import type { BabData, GameData, MekanikData } from '../src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'src', 'data');
const ASSETS_DIR = path.join(ROOT_DIR, 'public', 'assets');

function readJsonFile<T>(filePath: string): T {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as T;
}

function runCli(): void {
  const game = readJsonFile<GameData>(path.join(DATA_DIR, 'game.json'));
  const files = fs.readdirSync(DATA_DIR);

  const bab: BabData[] = files
    .filter((file) => /^bab\d+\.json$/i.test(file))
    .sort()
    .map((file) => readJsonFile<BabData>(path.join(DATA_DIR, file)));

  const mekanik: MekanikData[] = files
    .filter((file) => /^m\d+\.json$/i.test(file))
    .sort()
    .map((file) => readJsonFile<MekanikData>(path.join(DATA_DIR, file)));

  const result = validateGameData(
    { game, bab, mekanik },
    {
      checkAssetExists: (relativeAssetPath: string) =>
        fs.existsSync(path.join(ASSETS_DIR, relativeAssetPath)),
    },
  );

  console.log('=== Hasil Validasi Data GBL (Track A) ===');
  console.log(
    `Total ID: ${result.ringkasan.totalId} | lanjutKe: ${result.ringkasan.totalLanjutKe} | Ending: ${result.ringkasan.totalEnding} | Aset: ${result.ringkasan.totalAset}`,
  );

  if (result.warnings.length > 0) {
    console.log('\nPeringatan:');
    for (const warning of result.warnings) {
      console.warn(`- [${warning.kategori}] ${warning.pesan}`);
    }
  }

  if (!result.valid) {
    console.error(`\nDitemukan ${result.errors.length} error:`);
    for (const err of result.errors) {
      console.error(`- [${err.kategori}] ${err.pesan}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log('\nStatus: VALID (semua pemeriksaan lolos).');
}

runCli();
