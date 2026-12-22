import type Phaser from 'phaser';
import gameDataUrl from '../data/game.json?url';
import bab1DataUrl from '../data/bab1.json?url';
import bab2DataUrl from '../data/bab2.json?url';
import bab3DataUrl from '../data/bab3.json?url';
import bab4DataUrl from '../data/bab4.json?url';
import m1DataUrl from '../data/m1.json?url';
import m2DataUrl from '../data/m2.json?url';

export const BAB_KEYS = ['bab1', 'bab2', 'bab3', 'bab4'] as const;
export const MEKANIK_KEYS = ['m1', 'm2'] as const;

export function preloadGameData(scene: Phaser.Scene): void {
  scene.load.json('game', gameDataUrl);
  scene.load.json('bab1', bab1DataUrl);
  scene.load.json('bab2', bab2DataUrl);
  scene.load.json('bab3', bab3DataUrl);
  scene.load.json('bab4', bab4DataUrl);
  scene.load.json('m1', m1DataUrl);
  scene.load.json('m2', m2DataUrl);
}
