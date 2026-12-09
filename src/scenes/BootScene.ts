import Phaser from 'phaser';
import { preloadGameData } from '../systems/loader';
import { mountQaDebugOverlay } from '../systems/qaDebug';
import { initState } from '../systems/state';
import { validateGameData } from '../systems/validator';
import type { BabData, GameData, MekanikData } from '../types';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    preloadGameData(this);
  }

  create(): void {
    const game = this.cache.json.get('game') as GameData;
    const bab1 = this.cache.json.get('bab1') as BabData;
    const m1 = this.cache.json.get('m1') as MekanikData;

    const validasi = validateGameData({
      game,
      bab: [bab1],
      mekanik: [m1],
    });

    const state = initState(game) ?? undefined;

    const qaMode =
      new URLSearchParams(window.location.search).get('qa') === '1';

    window.__GBL_DEBUG__ = {
      qaMode,
      data: {
        game,
        bab: { bab1 },
        mekanik: { m1 },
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
