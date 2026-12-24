import type Phaser from 'phaser';
import { getGameState } from './state.ts';
import { saveProgress, type SavedProgress } from './storage.ts';
import type { BabData, GameData, MekanikData } from '../types/index.ts';

const ALL_SCENE_KEYS = [
  'MainMenuScene',
  'ComicIntroScene',
  'BabScene',
  'MekanikScene',
  'EndingScene',
] as const;

export function getAllBab(scene: Phaser.Scene): BabData[] {
  const keys = ['bab1', 'bab2', 'bab3', 'bab4'];
  const result: BabData[] = [];
  for (const key of keys) {
    const item = scene.cache.json.get(key) as BabData | undefined;
    if (item) result.push(item);
  }
  return result;
}

export function getAllMekanik(scene: Phaser.Scene): MekanikData[] {
  const keys = ['m1', 'm2'];
  const result: MekanikData[] = [];
  for (const key of keys) {
    const item = scene.cache.json.get(key) as MekanikData | undefined;
    if (item) result.push(item);
  }
  return result;
}

export function stopOtherScenes(game: Phaser.Game, exceptKey: string): void {
  for (const key of ALL_SCENE_KEYS) {
    if (key !== exceptKey && game.scene.isActive(key)) {
      game.scene.stop(key);
    }
  }
}

export function persistCurrentState(): void {
  const state = getGameState();
  if (!state) return;
  const snap = state.getSnapshot();
  saveProgress({
    indikator: snap.indikator,
    flag: snap.flag,
    posisi: snap.posisi,
  });
}

export function getSavedTargetLabel(
  scene: Phaser.Scene,
  saved: SavedProgress,
): string | null {
  const babList = getAllBab(scene);
  const bab = babList.find((b) => b.id === saved.posisi.id);
  if (bab) {
    return bab.nomor ? `Bab ${bab.nomor}` : (bab.judul ?? bab.lokasi ?? bab.id);
  }
  const mekList = getAllMekanik(scene);
  const mek = mekList.find((m) => m.id === saved.posisi.id);
  if (mek) {
    return mek.id === 'm1' ? 'Mekanik 1' : mek.id === 'm2' ? 'Mekanik 2' : mek.judul;
  }
  return null;
}

export function resumeSavedProgress(
  scene: Phaser.Scene,
  saved: SavedProgress,
): boolean {
  const label = getSavedTargetLabel(scene, saved);
  if (!label) return false;
  const state = getGameState();
  if (!state) return false;

  state.reset('resume');
  for (const [id, val] of Object.entries(saved.indikator)) {
    state.setIndikator(id, val, 'resume');
  }
  for (const [id, val] of Object.entries(saved.flag)) {
    state.setFlag(id, Boolean(val), 'resume');
  }
  goToTarget(scene, saved.posisi.id);
  return true;
}

export function goToTarget(scene: Phaser.Scene, targetId: string): void {
  const gameData = scene.cache.json.get('game') as GameData;
  const babList = getAllBab(scene);
  const mekanikList = getAllMekanik(scene);

  if (targetId === 'menu' || targetId === 'MainMenuScene') {
    stopOtherScenes(scene.game, 'MainMenuScene');
    scene.scene.start('MainMenuScene');
    return;
  }

  if (targetId === 'pembuka' || targetId === 'ComicIntroScene') {
    stopOtherScenes(scene.game, 'ComicIntroScene');
    scene.scene.start('ComicIntroScene');
    return;
  }

  const targetBab = babList.find((b) => b.id === targetId);
  if (targetBab) {
    stopOtherScenes(scene.game, 'BabScene');
    scene.scene.start('BabScene', { targetId: targetBab.id, data: targetBab });
    return;
  }

  const targetMekanik = mekanikList.find((m) => m.id === targetId);
  if (targetMekanik) {
    stopOtherScenes(scene.game, 'MekanikScene');
    scene.scene.start('MekanikScene', {
      targetId: targetMekanik.id,
      data: targetMekanik,
    });
    return;
  }

  const targetEnding = gameData.ending.find((e) => e.id === targetId);
  if (targetId === 'ending' || targetEnding) {
    stopOtherScenes(scene.game, 'EndingScene');
    scene.scene.start('EndingScene', {
      targetId: targetEnding?.id ?? 'ending',
      data: targetEnding,
    });
    return;
  }

  console.warn(`[NAT-FOMO Flow] Target tidak dikenal: "${targetId}"`);
  stopOtherScenes(scene.game, 'MainMenuScene');
  scene.scene.start('MainMenuScene');
}
