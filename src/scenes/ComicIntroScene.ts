import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { FIGMA_ASSETS } from '../systems/figmaAssets.ts';
import { goToTarget } from '../systems/flow.ts';
import { drawScreen, escHtml, renderBgImg } from '../systems/ui.ts';
import type { GameData } from '../types/index.ts';

const OP_IMG: Record<string, string> = {
  op_01: FIGMA_ASSETS.op_01,
  op_02: FIGMA_ASSETS.op_02,
  op_03: FIGMA_ASSETS.op_03,
};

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
      .map((_, k) =>
        k === this.step
          ? `<img src="${FIGMA_ASSETS.dot_active}" alt="" style="width:32px;height:14px" />`
          : `<img src="${FIGMA_ASSETS.dot_inactive}" alt="" style="width:14px;height:14px" />`,
      )
      .join('');

    const stage = drawScreen(
      `${renderBgImg(OP_IMG[panel.id] ?? FIGMA_ASSETS.op_01)}
      <button class="nf-btn-blue" style="position:absolute;right:32px;top:27px;width:154px;height:56px" data-act="skip">Lewati</button>
      <button class="nf-panel-dark" style="left:140px;top:524px;width:1000px;height:130px;padding:18px 32px;text-align:left" data-act="next">
        <div style="font-size:13px;font-weight:700;letter-spacing:1.2px;color:#ffd23e">${escHtml(panel.pembicara)}</div>
        <div style="font-size:21px;font-weight:500;line-height:29px;color:#fff;margin-top:4px;max-width:780px">${escHtml(panel.teks)}</div>
        <div style="position:absolute;right:30px;bottom:20px;font-size:14px;font-weight:500;color:#c9c3ee">Klik untuk lanjut</div>
      </button>
      <div style="position:absolute;left:0;right:0;top:674px;display:flex;justify-content:center;gap:10px">${dots}</div>`,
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
