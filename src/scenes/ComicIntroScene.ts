import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { goToTarget } from '../systems/flow.ts';
import { clearUiStage, createQaIdBadge } from '../systems/ui.ts';
import type { GameData, PanelKomikConfig } from '../types/index.ts';

function renderPanelIllustration(panel: PanelKomikConfig, index: number): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = 'nf-comic-art';

  const palettes = [
    'linear-gradient(135deg, #f59e0b 0%, #c084fc 55%, #4c1d95 100%)',
    'linear-gradient(135deg, #3b82f6 0%, #a855f7 52%, #ec4899 100%)',
    'linear-gradient(135deg, #7c3aed 0%, #f97316 100%)',
  ];
  wrap.style.background = palettes[index % palettes.length];

  const card = document.createElement('div');
  card.style.width = '100%';
  card.style.height = '100%';
  card.style.borderRadius = '18px';
  card.style.border = '2px dashed rgba(255,255,255,0.65)';
  card.style.background = 'rgba(20, 10, 43, 0.34)';
  card.style.display = 'flex';
  card.style.flexDirection = 'column';
  card.style.alignItems = 'center';
  card.style.justifyContent = 'center';
  card.style.textAlign = 'center';
  card.style.padding = '24px';
  card.style.gap = '14px';

  // Visual ringkas berbasis ikon/komposisi per panel
  const visualRow = document.createElement('div');
  visualRow.style.display = 'flex';
  visualRow.style.gap = '16px';
  visualRow.style.alignItems = 'center';

  if (index === 0) {
    for (const txt of ['💬 12', '❤️ 99+', '🔔 !']) {
      const pill = document.createElement('div');
      pill.textContent = txt;
      pill.style.padding = '12px 20px';
      pill.style.borderRadius = '16px';
      pill.style.background = 'rgba(255,255,255,0.92)';
      pill.style.color = '#2b1652';
      pill.style.fontWeight = '800';
      pill.style.fontSize = '22px';
      pill.style.boxShadow = '0 10px 24px rgba(0,0,0,0.28)';
      visualRow.appendChild(pill);
    }
  } else if (index === 1) {
    const feeds = [
      { who: 'Kenji', msg: 'Nilai kuis: 95!', col: '#60a5fa' },
      { who: 'Mika', msg: 'Video viral baru!', col: '#f472b6' },
      { who: 'Sachi', msg: 'Tas edisi terbatas!', col: '#fbbf24' },
    ];
    for (const f of feeds) {
      const phone = document.createElement('div');
      phone.style.width = '180px';
      phone.style.padding = '16px';
      phone.style.borderRadius = '20px';
      phone.style.background = '#1e1038';
      phone.style.border = `3px solid ${f.col}`;
      phone.style.boxShadow = '0 12px 28px rgba(0,0,0,0.35)';
      const w = document.createElement('div');
      w.textContent = f.who;
      w.style.color = f.col;
      w.style.fontWeight = '800';
      w.style.fontSize = '15px';
      const m = document.createElement('div');
      m.textContent = f.msg;
      m.style.marginTop = '8px';
      m.style.fontSize = '14px';
      m.style.color = '#fff';
      phone.append(w, m);
      visualRow.appendChild(phone);
    }
  } else {
    const badge = document.createElement('div');
    badge.style.width = '128px';
    badge.style.height = '128px';
    badge.style.borderRadius = '999px';
    badge.style.background = '#f97316';
    badge.style.border = '5px solid #fff';
    badge.style.display = 'flex';
    badge.style.alignItems = 'center';
    badge.style.justifyContent = 'center';
    badge.style.fontSize = '62px';
    badge.style.fontWeight = '900';
    badge.style.color = '#fff';
    badge.style.boxShadow = '0 14px 36px rgba(0,0,0,0.35)';
    badge.textContent = 'N';
    visualRow.appendChild(badge);
  }

  const tag = document.createElement('div');
  tag.className = 'nf-kick';
  tag.textContent = `PLACEHOLDER KOMIK · g2_comic_${panel.id}.webp`;

  const desc = document.createElement('p');
  desc.style.fontSize = '16px';
  desc.style.maxWidth = '720px';
  desc.style.lineHeight = '1.45';
  desc.style.color = 'rgba(255,255,255,0.92)';
  desc.textContent = panel.deskripsiVisual;

  card.append(visualRow, tag, desc);
  wrap.appendChild(card);
  return wrap;
}

export class ComicIntroScene extends Phaser.Scene {
  private index = 0;

  constructor() {
    super('ComicIntroScene');
  }

  create(): void {
    this.index = 0;
    this.renderCurrentPanel();
  }

  private renderCurrentPanel(): void {
    const gameData = this.cache.json.get('game') as GameData;
    const panels = gameData.pembuka ?? [];
    if (panels.length === 0) {
      goToTarget(this, 'bab_1');
      return;
    }

    const panel = panels[Math.min(this.index, panels.length - 1)];
    const isLast = this.index >= panels.length - 1;
    const stage = clearUiStage();

    const bg = document.createElement('div');
    bg.className = 'nf-full-bg';

    const wrap = document.createElement('div');
    wrap.className = 'nf-comic-wrap';

    const top = document.createElement('div');
    top.className = 'nf-comic-top';
    const kicker = document.createElement('div');
    kicker.className = 'nf-kick';
    kicker.textContent = `PEMBUKA · PANEL ${this.index + 1} DARI ${panels.length}`;
    const skipBtn = document.createElement('button');
    skipBtn.className = 'nf-btn nf-btn-outline nf-btn-sm';
    skipBtn.textContent = 'Lewati';
    skipBtn.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      goToTarget(this, 'bab_1');
    });
    top.append(kicker, skipBtn);

    const card = document.createElement('div');
    card.className = 'nf-comic-card';

    const art = renderPanelIllustration(panel, this.index);

    const caption = document.createElement('div');
    caption.className = 'nf-comic-caption';

    const txtCol = document.createElement('div');
    const who = document.createElement('div');
    who.className = 'nf-kick';
    who.style.marginBottom = '6px';
    who.textContent = panel.pembicara;
    const txt = document.createElement('div');
    txt.className = 'nf-comic-text';
    txt.textContent = panel.teks;
    txtCol.append(who, txt);

    const nextBtn = document.createElement('button');
    nextBtn.className = 'nf-btn nf-btn-primary';
    nextBtn.textContent = isLast ? 'Mulai Bab 1 →' : 'Lanjut →';
    nextBtn.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      if (isLast) {
        goToTarget(this, 'bab_1');
      } else {
        this.index += 1;
        this.renderCurrentPanel();
      }
    });

    caption.append(txtCol, nextBtn);
    card.append(art, caption);

    const dots = document.createElement('div');
    dots.className = 'nf-dots';
    panels.forEach((_, i) => {
      const dot = document.createElement('span');
      if (i === this.index) dot.className = 'active';
      dots.appendChild(dot);
    });

    wrap.append(top, card, dots);
    bg.appendChild(wrap);
    stage.appendChild(bg);

    const qaBadge = createQaIdBadge(panel.id);
    if (qaBadge) stage.appendChild(qaBadge);
  }
}
