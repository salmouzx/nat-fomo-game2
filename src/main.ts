import Phaser from 'phaser';

class DemoScene extends Phaser.Scene {
  constructor() {
    super('demo');
  }

  create() {
    const box = this.add
      .rectangle(960, 540, 320, 200, 0x4f46e5)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(960, 540, 'b1_obj_hp', { fontSize: '32px', color: '#ffffff' })
      .setOrigin(0.5);

    box.on('pointerdown', () => console.log('diklik: b1_obj_hp'));
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  width: 1920,
  height: 1080,
  parent: 'app',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [DemoScene],
});