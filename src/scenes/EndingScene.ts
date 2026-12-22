import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { goToTarget } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import { clearProgress, unlockEnding } from '../systems/storage.ts';
import { drawDummyScreen, DUMMY_IMG, escHtml } from '../systems/ui.ts';
import type { DebriefConfig, EndingConfig, GameData } from '../types/index.ts';

interface EndingSceneInitData {
  targetId?: string;
  fromQa?: boolean;
  data?: EndingConfig;
}

export class EndingScene extends Phaser.Scene {
  private ending!: EndingConfig;
  private debrief: DebriefConfig | null = null;
  private gameData!: GameData;

  constructor() {
    super('EndingScene');
  }

  init(initData?: EndingSceneInitData): void {
    this.gameData = this.cache.json.get('game') as GameData;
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
    getGameState()?.setPosisi({ tipe: 'ending', id: this.ending.id }, 'ending_reached');
    unlockEnding(this.ending.id);
    clearProgress();
    audioManager.playBgm(this, 'g2_bgm_menu');
    this.renderEnding();
  }

  private renderEnding(): void {
    const snap = getGameState()?.getSnapshot();
    const barsHtml = this.gameData.indikator
      .map((ind) => {
        const val = snap?.indikator[ind.id] ?? ind.nilaiAwal;
        const max = ind.max ?? 5;
        const pips = Array.from(
          { length: max },
          (_, i) => `<i class="${i < val ? 'on' : ''}" style="height:9px"></i>`,
        ).join('');
        return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:7px"><div style="width:110px;font-size:13px;font-weight:700">${escHtml(ind.nama)}</div><div class="nf-pips" style="flex:1;margin:0">${pips}</div><b style="width:20px;color:#fcd34d">${val}</b></div>`;
      })
      .join('');

    const stage = drawDummyScreen(
      `<div class="nf-por" style="left:40px;top:40px;width:640px;bottom:40px;background:#2b1652 url(${DUMMY_IMG[this.ending.id] ?? ''}) center/contain no-repeat"></div>
      <div class="nf-panel" style="left:710px;top:60px;width:530px;bottom:60px;padding:30px">
        <div class="nf-kick">ENDING · ${escHtml(this.ending.id)}</div>
        <div style="font-size:34px;font-weight:900;line-height:1.1;margin:6px 0 10px">${escHtml(this.ending.judul)}</div>
        <div style="font-size:16px;line-height:1.55;margin-bottom:18px">${escHtml(this.ending.teks ?? '')}</div>
        ${barsHtml}
        <div style="position:absolute;right:30px;bottom:26px"><button class="nf-btn y" data-act="debrief">Lihat refleksi</button></div>
      </div>`,
      this.ending.id,
    );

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
        return `<div class="nf-panel" style="position:relative;flex:1;padding:12px 14px;border-radius:16px"><div style="font-size:13px;font-weight:700;display:flex;gap:6px;align-items:center"><span class="nf-ic" style="background:${ind.warna ?? '#fcd34d'}"></span>${escHtml(ind.nama)}</div><div style="font-size:28px;font-weight:900;color:#fcd34d">${val}<span style="font-size:14px;color:#fff;opacity:.7"> / ${ind.max ?? 5}</span></div></div>`;
      })
      .join('');

    const refItems =
      this.debrief?.pertanyaanRefleksi && this.debrief.pertanyaanRefleksi.length > 0
        ? this.debrief.pertanyaanRefleksi
        : [this.debrief?.refleksi ?? ''];

    const cols: Array<[string, string[]]> = [
      ['Refleksi', refItems],
      ['Tanda bahaya', this.debrief?.tandaBahaya ?? []],
      ['Tips', this.debrief?.tips ?? []],
    ];

    const colsHtml = cols
      .map(
        ([t, a]) =>
          `<div style="flex:1;background:#fff;color:#2b1a4a;border-radius:20px;padding:20px 22px;height:340px"><div style="font-size:20px;font-weight:900;color:#652f8e;margin-bottom:10px">${escHtml(t)}</div>${a.map((x) => `<div style="font-size:15px;line-height:1.45;margin-bottom:10px;padding-left:14px;position:relative"><span style="position:absolute;left:0;color:#e0a800">•</span>${escHtml(x)}</div>`).join('')}</div>`,
      )
      .join('');

    const stage = drawDummyScreen(
      `<div style="position:absolute;left:0;right:0;top:34px;text-align:center"><div class="nf-kick">DEBRIEF</div><div style="font-size:36px;font-weight:900">Minggu Naomi sudah selesai</div></div>
      <div style="position:absolute;left:60px;right:60px;top:120px;display:flex;gap:12px">${statCards}</div>
      <div style="position:absolute;left:60px;right:60px;top:230px;display:flex;gap:16px">${colsHtml}</div>
      <div style="position:absolute;left:0;right:0;bottom:36px;display:flex;gap:14px;justify-content:center">
        <button class="nf-btn y" data-act="restart">Main lagi</button>
        <button class="nf-btn o" data-act="home">Kembali ke menu</button>
      </div>`,
      this.debrief?.id ?? 'debrief',
    );

    stage.querySelector('[data-act="restart"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      clearProgress();
      getGameState()?.reset('main_lagi');
      goToTarget(this, 'pembuka');
    });
    stage.querySelector('[data-act="home"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      goToTarget(this, 'menu');
    });
  }
}
