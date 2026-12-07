import Phaser from 'phaser';
import { preloadGameData } from '../systems/loader';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    preloadGameData(this);
  }

  create(): void {
    this.scene.start('MainMenuScene');
  }
}
