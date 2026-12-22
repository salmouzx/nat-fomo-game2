import Phaser from 'phaser';
import './style.css';
import './natfomo.css';
import { BootScene } from './scenes/BootScene.ts';
import { MainMenuScene } from './scenes/MainMenuScene.ts';
import { ComicIntroScene } from './scenes/ComicIntroScene.ts';
import { BabScene } from './scenes/BabScene.ts';
import { MekanikScene } from './scenes/MekanikScene.ts';
import { EndingScene } from './scenes/EndingScene.ts';

new Phaser.Game({
  type: Phaser.AUTO,
  width: 1280,
  height: 720,
  parent: 'app',
  backgroundColor: '#140a2b',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    BootScene,
    MainMenuScene,
    ComicIntroScene,
    BabScene,
    MekanikScene,
    EndingScene,
  ],
});
