import type { PosisiAlur } from '../types/index.ts';

export interface SceneSummary {
  key: string;
  active: boolean;
  paused: boolean;
  sleeping: boolean;
}

export interface SceneJumpPlan {
  targetSceneKey: string | null;
  scenesToStop: string[];
}

const DEFAULT_SCENE_CANDIDATES: Record<PosisiAlur['tipe'], string[]> = {
  menu: ['MainMenuScene'],
  bab: ['BabScene', 'GameplayScene', 'ExploreScene'],
  mekanik: ['MekanikScene', 'MinigameScene'],
  ending: ['EndingScene', 'DebriefScene'],
};

/**
 * Menentukan scene Phaser tujuan untuk lompat QA beserta daftar scene lain yang sedang berjalan
 * dan perlu dihentikan agar tidak menumpuk di belakang/atas scene tujuan.
 */
export function planSceneJump(
  scenes: SceneSummary[],
  tipe: PosisiAlur['tipe'],
  id: string,
): SceneJumpPlan {
  const exact = scenes.find(
    (scene) => scene.key.toLowerCase() === id.toLowerCase(),
  );

  let targetKey: string | null = exact ? exact.key : null;

  if (!targetKey) {
    for (const candidate of DEFAULT_SCENE_CANDIDATES[tipe]) {
      const found = scenes.find(
        (scene) => scene.key.toLowerCase() === candidate.toLowerCase(),
      );
      if (found) {
        targetKey = found.key;
        break;
      }
    }
  }

  if (!targetKey) {
    return { targetSceneKey: null, scenesToStop: [] };
  }

  const scenesToStop = scenes
    .filter(
      (scene) =>
        scene.key !== targetKey &&
        (scene.active || scene.paused || scene.sleeping),
    )
    .map((scene) => scene.key);

  return {
    targetSceneKey: targetKey,
    scenesToStop,
  };
}
