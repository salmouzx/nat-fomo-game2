import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { goToTarget } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import { clearProgress, unlockEnding } from '../systems/storage.ts';
import { clearUiStage, createHudBar, createQaIdBadge } from '../systems/ui.ts';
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
    const state = getGameState();
    state?.setPosisi({ tipe: 'ending', id: this.ending.id }, 'ending_reached');
    unlockEnding(this.ending.id);
    clearProgress();

    audioManager.playBgm(this, 'g2_bgm_menu');
    this.renderEndingCard();
  }

  private renderEndingCard(): void {
    const stage = clearUiStage();
    const bg = document.createElement('div');
    bg.className = 'nf-full-bg';
    bg.appendChild(createHudBar(this.gameData));

    const wrap = document.createElement('div');
    wrap.className = 'nf-comic-wrap';

    const card = document.createElement('div');
    card.className = 'nf-panel';
    card.style.maxWidth = '860px';
    card.style.textAlign = 'center';
    card.style.padding = '36px 40px';

    const paletteByEnd: Record<string, string> = {
      end_1: '#34d399',
      end_2: '#fbbf24',
      end_3: '#f87171',
    };
    const accentColor = paletteByEnd[this.ending.id] ?? '#fcd34d';

    const badge = document.createElement('div');
    badge.className = 'nf-kick';
    badge.style.color = accentColor;
    badge.textContent = `ENDING TERCAPAI · ${this.ending.id.toUpperCase()}`;

    const h = document.createElement('h1');
    h.style.fontSize = '38px';
    h.style.fontWeight = '900';
    h.style.marginTop = '10px';
    h.textContent = this.ending.judul;

    const visualBox = document.createElement('div');
    visualBox.style.margin = '20px auto';
    visualBox.style.padding = '22px';
    visualBox.style.borderRadius = '18px';
    visualBox.style.border = `2px dashed ${accentColor}`;
    visualBox.style.background = 'rgba(255,255,255,0.06)';
    visualBox.style.maxWidth = '640px';
    const vTag = document.createElement('div');
    vTag.style.fontSize = '11px';
    vTag.style.fontWeight = '800';
    vTag.style.color = accentColor;
    vTag.textContent = `PLACEHOLDER ILUSTRASI · g2_${this.ending.id === 'end_1' ? 'end_seimbang' : this.ending.id === 'end_2' ? 'end_mulai' : 'end_kewalahan'}.webp`;
    const vDesc = document.createElement('div');
    vDesc.style.fontSize = '14px';
    vDesc.style.opacity = '0.84';
    vDesc.style.marginTop = '6px';
    vDesc.textContent = this.ending.deskripsiVisual ?? '';
    visualBox.append(vTag, vDesc);

    const p = document.createElement('p');
    p.className = 'nf-panel-body';
    p.style.fontSize = '18px';
    p.style.maxWidth = '720px';
    p.style.margin = '0 auto';
    p.textContent = this.ending.teks ?? '';

    const actions = document.createElement('div');
    actions.className = 'nf-menu-actions';
    const btnDebrief = document.createElement('button');
    btnDebrief.className = 'nf-btn nf-btn-primary';
    btnDebrief.textContent = 'Lihat Refleksi & Debrief →';
    btnDebrief.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderDebrief();
    });
    actions.appendChild(btnDebrief);

    card.append(badge, h, visualBox, p, actions);
    wrap.appendChild(card);
    bg.appendChild(wrap);
    stage.appendChild(bg);

    const qaBadge = createQaIdBadge(this.ending.id);
    if (qaBadge) stage.appendChild(qaBadge);
  }

  private renderDebrief(): void {
    const stage = clearUiStage();
    const bg = document.createElement('div');
    bg.className = 'nf-full-bg';

    const wrap = document.createElement('div');
    wrap.className = 'nf-comic-wrap';

    const panel = document.createElement('div');
    panel.className = 'nf-panel';
    panel.style.maxWidth = '1060px';
    panel.style.width = '94%';

    const kick = document.createElement('div');
    kick.className = 'nf-kick';
    kick.style.textAlign = 'center';
    kick.textContent = 'DEBRIEF';

    const title = document.createElement('h2');
    title.className = 'nf-panel-title';
    title.style.textAlign = 'center';
    title.style.fontSize = '30px';
    title.style.marginTop = '4px';
    title.textContent = 'Minggu Naomi sudah selesai';

    // Ringkasan 5 indikator akhir
    const hudRow = createHudBar(this.gameData);
    hudRow.style.position = 'static';
    hudRow.style.justifyContent = 'center';
    hudRow.style.marginTop = '16px';

    const grid = document.createElement('div');
    grid.className = 'nf-debrief-grid';

    const makeCol = (heading: string, items: string[]): HTMLDivElement => {
      const col = document.createElement('div');
      col.className = 'nf-debrief-col';
      const h4 = document.createElement('h4');
      h4.textContent = heading;
      const ul = document.createElement('ul');
      for (const item of items) {
        const li = document.createElement('li');
        li.textContent = item;
        ul.appendChild(li);
      }
      col.append(h4, ul);
      return col;
    };

    const refItems =
      this.debrief?.pertanyaanRefleksi && this.debrief.pertanyaanRefleksi.length > 0
        ? this.debrief.pertanyaanRefleksi
        : [this.debrief?.refleksi ?? ''];

    grid.append(
      makeCol('Refleksi', refItems),
      makeCol('Tanda bahaya', this.debrief?.tandaBahaya ?? []),
      makeCol('Tips', this.debrief?.tips ?? []),
    );

    const actions = document.createElement('div');
    actions.className = 'nf-menu-actions';

    const btnAgain = document.createElement('button');
    btnAgain.className = 'nf-btn nf-btn-primary';
    btnAgain.textContent = 'Main lagi';
    btnAgain.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      clearProgress();
      getGameState()?.reset('main_lagi');
      goToTarget(this, 'pembuka');
    });

    const btnMenu = document.createElement('button');
    btnMenu.className = 'nf-btn nf-btn-outline';
    btnMenu.textContent = 'Kembali ke menu';
    btnMenu.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      goToTarget(this, 'menu');
    });

    actions.append(btnAgain, btnMenu);
    panel.append(kick, title, hudRow, grid, actions);
    wrap.appendChild(panel);
    bg.appendChild(wrap);
    stage.appendChild(bg);

    const qaBadge = createQaIdBadge(this.debrief?.id ?? 'debrief');
    if (qaBadge) stage.appendChild(qaBadge);
  }
}
