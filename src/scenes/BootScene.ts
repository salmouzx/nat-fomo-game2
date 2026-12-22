import Phaser from 'phaser';
import { BAB_KEYS, MEKANIK_KEYS, preloadGameData } from '../systems/loader.ts';
import { mountQaDebugOverlay } from '../systems/qaDebug.ts';
import { initState } from '../systems/state.ts';
import { validateGameData } from '../systems/validator.ts';
import type { BabData, GameData, MekanikData } from '../types/index.ts';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    preloadGameData(this);
  }

  create(): void {
    const game = this.cache.json.get('game') as GameData;

    const babRecord: Record<string, BabData> = {};
    const babList: BabData[] = [];
    for (const key of BAB_KEYS) {
      const item = this.cache.json.get(key) as BabData | undefined;
      if (item) {
        babRecord[key] = item;
        babList.push(item);
      }
    }

    const mekanikRecord: Record<string, MekanikData> = {};
    const mekanikList: MekanikData[] = [];
    for (const key of MEKANIK_KEYS) {
      const item = this.cache.json.get(key) as MekanikData | undefined;
      if (item) {
        mekanikRecord[key] = item;
        mekanikList.push(item);
      }
    }

    const validasi = validateGameData({
      game,
      bab: babList,
      mekanik: mekanikList,
    });

    const state = initState(game) ?? undefined;

    const qaMode =
      new URLSearchParams(window.location.search).get('qa') === '1';

    window.__GBL_DEBUG__ = {
      qaMode,
      data: {
        game,
        bab: babRecord,
        mekanik: mekanikRecord,
      },
      validasi,
      waktuValidasi: new Date().toISOString(),
      state,
    };

    if (qaMode) {
      window.__GBL_DEBUG__.qa = mountQaDebugOverlay(
        this.game,
        window.__GBL_DEBUG__,
      );
    }

    if (!validasi.valid) {
      console.error('[GBL Validator] Validasi data gagal:', validasi.errors);
    } else if (qaMode) {
      console.info(
        '[GBL Validator] QA Mode aktif, data valid:',
        validasi.ringkasan,
      );
    }

    this.scene.start('MainMenuScene');
  }
}
