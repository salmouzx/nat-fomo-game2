import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { goToTarget } from '../systems/flow.ts';
import { drawDummyScreen, escHtml, renderBgImg } from '../systems/ui.ts';
import type { GameData } from '../types/index.ts';

export class ComicIntroScene extends Phaser.Scene {
  private step = 0;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor() {
    super('ComicIntroScene');
  }

  create(): void {
    this.step = 0;
    this.renderPanel();

    this.keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.next();
      }
    };
    window.addEventListener('keydown', this.keyHandler);

    const cleanup = () => {
      if (this.keyHandler) {
        window.removeEventListener('keydown', this.keyHandler);
        this.keyHandler = null;
      }
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
  }

  private next(): void {
    const gameData = this.cache.json.get('game') as GameData;
    const panels = gameData.pembuka ?? [];
    this.step += 1;
    if (this.step >= panels.length) {
      goToTarget(this, 'bab_1');
    } else {
      this.renderPanel();
    }
  }

  private renderPanel(): void {
    const gameData = this.cache.json.get('game') as GameData;
    const panels = gameData.pembuka ?? [];
    if (panels.length === 0) {
      goToTarget(this, 'bab_1');
      return;
    }

    const panel = panels[Math.min(this.step, panels.length - 1)];
    const dots = panels
      .map(
        (_, k) =>
          `<i style="display:inline-block;width:${k === this.step ? 28 : 10}px;height:10px;border-radius:5px;background:${k === this.step ? '#fcd34d' : 'rgba(255,255,255,.4)'};margin:0 4px"></i>`,
      )
      .join('');

    const stage = drawDummyScreen(
      `${renderBgImg(panel.id)}
      <button class="nf-btn o" style="position:absolute;right:64px;top:62px;height:42px;font-size:15px" data-act="skip">Lewati</button>
      <button class="nf-panel" style="left:140px;right:140px;bottom:70px;padding:20px 28px;text-align:left" data-act="next">
        <div class="nf-kick">${escHtml(panel.pembicara)}</div>
        <div style="font-size:22px;font-weight:600;margin-top:4px">${escHtml(panel.teks)}</div>
        <div style="position:absolute;right:24px;bottom:16px;font-size:13px;opacity:.75">Klik untuk lanjut</div>
      </button>
      <div style="position:absolute;left:0;right:0;bottom:44px;text-align:center">${dots}</div>`,
      panel.id,
    );

    stage.querySelector('[data-act="skip"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      goToTarget(this, 'bab_1');
    });
    stage.querySelector('[data-act="next"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.next();
    });
  }
}
