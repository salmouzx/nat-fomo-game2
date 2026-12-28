import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { FIGMA_ASSETS, INDICATOR_ICON_MAP } from '../systems/figmaAssets.ts';
import { goToTarget, stopOtherScenes } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import { clearProgress, unlockEnding } from '../systems/storage.ts';
import { drawScreen, escHtml } from '../systems/ui.ts';
import type { DebriefConfig, EndingConfig, GameData } from '../types/index.ts';

interface EndingSceneInitData {
  targetId?: string;
  fromQa?: boolean;
  data?: EndingConfig;
  previewOnly?: boolean;
}

const END_IMG: Record<string, string> = {
  end_1: FIGMA_ASSETS.end_1,
  end_2: FIGMA_ASSETS.end_2,
  end_3: FIGMA_ASSETS.end_3,
};

export class EndingScene extends Phaser.Scene {
  private ending!: EndingConfig;
  private debrief: DebriefConfig | null = null;
  private gameData!: GameData;
  private previewOnly = false;

  constructor() {
    super('EndingScene');
  }

  init(initData?: EndingSceneInitData): void {
    this.gameData = this.cache.json.get('game') as GameData;
    this.previewOnly = Boolean(initData?.previewOnly);
    const state = getGameState();

    if (initData?.data) {
      this.ending = initData.data;
      this.debrief =
        this.gameData.debrief.find((d) => d.id === this.ending.debriefId) ?? null;
    } else {
      const evaluated = state?.evaluasiEnding();
      if (evaluated) {
        this.ending = evaluated.ending;
        this.debrief = evaluated.debrief;
      } else {
        this.ending = this.gameData.ending[this.gameData.ending.length - 1];
        this.debrief = this.gameData.debrief[0] ?? null;
      }
    }
  }

  create(): void {
    if (!this.previewOnly) {
      getGameState()?.setPosisi({ tipe: 'ending', id: this.ending.id }, 'ending_reached');
      unlockEnding(this.ending.id);
      clearProgress();
    }
    audioManager.playBgm(this, 'g2_bgm_menu');
    this.renderEnding();
  }

  private renderEnding(): void {
    const snap = getGameState()?.getSnapshot();
    const barsHtml = this.gameData.indikator
      .map((ind) => {
        const val = snap?.indikator[ind.id] ?? ind.nilaiAwal;
        const max = ind.max ?? 5;
        const iconUrl = INDICATOR_ICON_MAP[ind.id] ?? '';
        const pips = Array.from(
          { length: max },
          (_, i) => `<i class="${i < val ? 'on' : ''}" style="height:14px"></i>`,
        ).join('');
        return `<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">
          <img src="${iconUrl}" alt="" style="width:28px;height:28px;object-fit:contain;flex:none" />
          <div style="width:94px;font-size:15px;font-weight:700">${escHtml(ind.nama)}</div>
          <div class="nf-pips" style="flex:1;margin:0;gap:5px">${pips}</div>
          <b style="width:22px;text-align:right;font-family:var(--nf-font-display);font-size:19px;color:#ffd23e">${val}</b>
        </div>`;
      })
      .join('');

    const bodyHtml = this.previewOnly
      ? `<div style="padding:14px 16px;border-radius:12px;background:rgba(20,12,76,0.45);border:2px solid #7a6bf5;font-size:14px;line-height:1.5;color:#dbe4ff">Pratinjau dari Galeri Ending. Nilai indikator Naomi muncul kalau kamu menamatkan minggunya langsung.</div>`
      : `<div>${barsHtml}</div>`;

    const actionBtns = this.previewOnly
      ? `<button class="nf-btn-blue" style="width:206px;height:54px" data-act="gallery">Kembali ke Galeri</button>`
      : `<button class="nf-btn-teal" style="width:206px;height:54px" data-act="debrief">Lihat refleksi</button>`;

    const endingNum = this.ending.id.replace('end_', '');
    const stage = drawScreen(
      `<div class="nf-portrait-frame" style="left:40px;top:172px;width:650px;height:380px;background:#1e1469;padding:6px">
        <img src="${END_IMG[this.ending.id] ?? FIGMA_ASSETS.end_1}" alt="${escHtml(this.ending.judul)}" style="border-radius:10px;object-fit:cover" />
      </div>
      <div class="nf-panel-gold" style="left:722px;top:64px;width:514px;height:590px;padding:42px 32px 26px;display:flex;flex-direction:column">
        <div class="nf-ribbon-purple">Ending ${escHtml(endingNum)}</div>
        <div style="font-family:var(--nf-font-display);font-size:32px;font-weight:700;line-height:1.15;margin:6px 0 14px">${escHtml(this.ending.judul)}</div>
        <div style="font-size:16px;line-height:1.55;color:#eef2ff;margin-bottom:26px">${escHtml(this.ending.teks ?? '')}</div>
        ${bodyHtml}
        <div style="margin-top:auto;text-align:right">${actionBtns}</div>
      </div>`,
      this.ending.id,
    );

    stage.querySelector('[data-act="gallery"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      stopOtherScenes(this.game, 'MainMenuScene');
      this.scene.start('MainMenuScene', { openGallery: true });
    });
    stage.querySelector('[data-act="debrief"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderDebrief();
    });
  }

  private renderDebrief(): void {
    const snap = getGameState()?.getSnapshot();
    const statCards = this.gameData.indikator
      .map((ind) => {
        const val = snap?.indikator[ind.id] ?? ind.nilaiAwal;
        const iconUrl = INDICATOR_ICON_MAP[ind.id] ?? '';
        return `<div class="nf-panel-dark" style="position:relative;flex:1;padding:12px 16px;display:flex;align-items:center;gap:12px">
          <img src="${iconUrl}" alt="" style="width:46px;height:46px;object-fit:contain;flex:none" />
          <div>
            <div style="font-size:14px;font-weight:700;color:#fff">${escHtml(ind.nama)}</div>
            <div style="font-family:var(--nf-font-display);font-size:28px;font-weight:700;color:#ffd23e;line-height:1.05">${val} <span style="font-size:18px;color:#e0e7ff">/ ${ind.max ?? 5}</span></div>
          </div>
        </div>`;
      })
      .join('');

    const refItems =
      this.debrief?.pertanyaanRefleksi && this.debrief.pertanyaanRefleksi.length > 0
        ? this.debrief.pertanyaanRefleksi
        : [this.debrief?.refleksi ?? ''];

    const cols: Array<[string, string, string[]]> = [
      ['Refleksi', FIGMA_ASSETS.deb_refleksi, refItems],
      ['Tanda bahaya', FIGMA_ASSETS.deb_bahaya, this.debrief?.tandaBahaya ?? []],
      ['Tips', FIGMA_ASSETS.deb_tips, this.debrief?.tips ?? []],
    ];

    const colsHtml = cols
      .map(
        ([t, iconUrl, a]) =>
          `<div class="nf-card-light" style="flex:1;padding:24px 26px;height:352px">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:18px">
              <img src="${iconUrl}" alt="" style="width:42px;height:42px;object-fit:contain" />
              <div style="font-family:var(--nf-font-display);font-size:24px;font-weight:700;color:#1e1469">${escHtml(t)}</div>
            </div>
            ${a.map((x) => `<div style="display:flex;gap:10px;font-size:16px;font-weight:500;line-height:1.45;margin-bottom:14px;color:#1e1469"><span style="width:10px;height:10px;border-radius:3px;background:#ffb220;margin-top:6px;flex:none"></span><span>${escHtml(x)}</span></div>`).join('')}
          </div>`,
      )
      .join('');

    const stage = drawScreen(
      `<div style="position:absolute;left:0;right:0;top:32px;text-align:center">
        <div style="font-size:14px;font-weight:700;letter-spacing:1.6px;color:#ffd23e">DEBRIEF</div>
        <div style="font-family:var(--nf-font-display);font-size:38px;font-weight:700;color:#fff;margin-top:2px">Minggu Naomi sudah selesai</div>
      </div>
      <div style="position:absolute;left:56px;right:56px;top:124px;display:flex;gap:14px">${statCards}</div>
      <div style="position:absolute;left:56px;right:56px;top:234px;display:flex;gap:18px">${colsHtml}</div>
      <div style="position:absolute;left:0;right:0;bottom:34px;display:flex;gap:16px;justify-content:center">
        <button class="nf-btn-teal" style="width:196px;height:54px" data-act="restart">Main lagi</button>
        <button class="nf-btn-blue" style="width:196px;height:54px" data-act="gallery">Galeri Ending</button>
        <button class="nf-btn-blue" style="width:216px;height:54px" data-act="home">Kembali ke menu</button>
      </div>`,
      this.debrief?.id ?? 'debrief',
    );

    stage.querySelector('[data-act="restart"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      clearProgress();
      getGameState()?.reset('main_lagi');
      goToTarget(this, 'pembuka');
    });
    stage.querySelector('[data-act="gallery"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      stopOtherScenes(this.game, 'MainMenuScene');
      this.scene.start('MainMenuScene', { openGallery: true });
    });
    stage.querySelector('[data-act="home"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      goToTarget(this, 'menu');
    });
  }
}
