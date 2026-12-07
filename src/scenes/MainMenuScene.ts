import Phaser from 'phaser';
import type { GameData } from '../types';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenuScene');
  }

  create(): void {
    this.add
      .text(960, 380, '[teks]', { fontSize: '64px', color: '#ffffff' })
      .setOrigin(0.5);

    const startButton = this.add
      .rectangle(960, 560, 320, 100, 0x4f46e5)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(960, 560, 'Mulai', { fontSize: '36px', color: '#ffffff' })
      .setOrigin(0.5);

    startButton.on('pointerdown', () => {
      const gameData = this.cache.json.get('game') as GameData;
      console.log('Mulai diklik, data game:', gameData);
    });
  }
}
