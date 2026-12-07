import type Phaser from 'phaser';
import gameDataUrl from '../data/game.json?url';
import bab1DataUrl from '../data/bab1.json?url';
import m1DataUrl from '../data/m1.json?url';

export function preloadGameData(scene: Phaser.Scene): void {
  scene.load.json('game', gameDataUrl);
  scene.load.json('bab1', bab1DataUrl);
  scene.load.json('m1', m1DataUrl);
}
