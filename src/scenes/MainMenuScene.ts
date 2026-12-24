import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { FIGMA_ASSETS } from '../systems/figmaAssets.ts';
import {
  getSavedTargetLabel,
  goToTarget,
  resumeSavedProgress,
  stopOtherScenes,
} from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import {
  clearProgress,
  loadProgress,
  loadUnlockedEndings,
} from '../systems/storage.ts';
import { drawScreen, escHtml, renderBgImg } from '../systems/ui.ts';
import type { GameData } from '../types/index.ts';

interface MainMenuInitData {
  openGallery?: boolean;
}

const END_IMG: Record<string, string> = {
  end_1: FIGMA_ASSETS.end_1,
  end_2: FIGMA_ASSETS.end_2,
  end_3: FIGMA_ASSETS.end_3,
};

export class MainMenuScene extends Phaser.Scene {
  private openGalleryOnStart = false;

  constructor() {
    super('MainMenuScene');
  }

  init(initData?: MainMenuInitData): void {
    this.openGalleryOnStart = Boolean(initData?.openGallery);
  }

  create(): void {
    const state = getGameState();
    state?.setPosisi({ tipe: 'menu', id: 'MainMenuScene' }, 'menu');
    audioManager.playBgm(this, 'g2_bgm_menu');
    if (this.openGalleryOnStart) {
      this.openGalleryOnStart = false;
      this.renderGaleri();
    } else {
      this.renderMenu();
    }
  }

  private renderMenu(): void {
    const gameData = this.cache.json.get('game') as GameData;
    const saved = loadProgress();
    const resumeLabel = saved ? getSavedTargetLabel(this, saved) : null;
    const unlockedCount = loadUnlockedEndings().filter((id) =>
      gameData.ending.some((e) => e.id === id),
    ).length;
    const totalEndings = gameData.ending.length;

    const primaryRowHtml =
      saved && resumeLabel
        ? `<div style="display:flex;gap:12px;width:100%">
            <button class="nf-btn-teal" style="flex:1.2;height:52px;font-size:19px" data-act="lanjut">Lanjutkan<span class="nf-menu-pill on-teal">${escHtml(resumeLabel)}</span></button>
            <button class="nf-btn-blue" style="flex:1;height:52px;font-size:18px" data-act="mulai">Mulai Baru</button>
          </div>`
        : `<button class="nf-btn-teal" style="width:100%;height:52px" data-act="mulai">Mulai</button>`;

    const stage = drawScreen(
      `${renderBgImg(FIGMA_ASSETS.bg_menu)}
      <div class="nf-menu-bubble" style="left:68px;top:92px;transform:rotate(-2.5deg)">
        <img class="nf-menu-bubble-av" src="${FIGMA_ASSETS.por_kenji}" alt="Kenji" />
        <div><div class="nf-menu-bubble-who">Kenji</div><div>Aku dapat 95! Kamu berapa?</div></div>
      </div>
      <div class="nf-menu-bubble" style="left:410px;top:142px;transform:rotate(1.5deg)">
        <img class="nf-menu-bubble-av" src="${FIGMA_ASSETS.por_mika}" alt="Mika" />
        <div><div class="nf-menu-bubble-who">Mika</div><div>Liat deh, lagi viral banget!</div></div>
      </div>
      <div class="nf-menu-bubble" style="left:934px;top:72px;transform:rotate(2deg)">
        <img class="nf-menu-bubble-av" src="${FIGMA_ASSETS.por_sachi}" alt="Sachi" />
        <div><div class="nf-menu-bubble-who">Sachi</div><div>Tas ini tinggal 3, ayo beli!</div></div>
      </div>
      <div class="nf-menu-bubble" style="left:718px;top:548px;transform:rotate(-1.8deg)">
        <img class="nf-menu-bubble-av" src="${FIGMA_ASSETS.icon_promo}" alt="Promo" style="background:#ffe7f6;padding:4px" />
        <div><div class="nf-menu-bubble-who" style="color:#ec4899">Promo</div><div>Flash sale 70%, hanya 1 jam!</div></div>
      </div>

      <img src="${FIGMA_ASSETS.logo_nat_fomo}" alt="NAT-FOMO" style="position:absolute;left:42px;top:214px;width:678px;height:158px;object-fit:contain;filter:drop-shadow(0 8px 18px rgba(15,8,45,.45))" />

      <div class="nf-panel-gold" style="left:66px;top:350px;width:628px;height:224px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px 26px 18px;gap:12px">
        <div style="text-align:center">
          <div style="font-size:12px;font-weight:700;letter-spacing:1.4px;color:#ffd23e">GIM EDUKASI · TRACK A</div>
          <div style="font-family:var(--nf-font-display);font-size:18px;font-weight:600;color:#fff;margin-top:2px">Naomi's Attention Training to Fight FOMO</div>
        </div>
        ${primaryRowHtml}
        <div style="display:flex;gap:10px;width:100%">
          <button class="nf-btn-blue" style="flex:1.1;height:48px;font-size:16px;padding:0 14px" data-act="cara">Cara Bermain</button>
          <button class="nf-btn-blue" style="flex:1;height:48px;font-size:16px;padding:0 14px" data-act="galeri">Galeri<span class="nf-menu-pill">${unlockedCount}/${totalEndings}</span></button>
          <button class="nf-btn-blue" style="flex:1;height:48px;font-size:16px;padding:0 14px" data-act="atur">Pengaturan</button>
        </div>
      </div>`,
      'MainMenuScene',
    );

    stage.querySelector('[data-act="lanjut"]')?.addEventListener('click', () => {
      if (!saved) return;
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      resumeSavedProgress(this, saved);
    });
    stage.querySelector('[data-act="mulai"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      clearProgress();
      getGameState()?.reset('mulai_baru');
      goToTarget(this, 'pembuka');
    });
    stage.querySelector('[data-act="cara"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderCara();
    });
    stage.querySelector('[data-act="galeri"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderGaleri();
    });
    stage.querySelector('[data-act="atur"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderAtur();
    });
  }

  private renderGaleri(): void {
    const gameData = this.cache.json.get('game') as GameData;
    const unlocked = new Set(loadUnlockedEndings());
    const unlockedCount = gameData.ending.filter((e) => unlocked.has(e.id)).length;

    const cardsHtml = gameData.ending
      .map((end, idx) => {
        const isOpen = unlocked.has(end.id);
        const num = end.id.replace('end_', '') || String(idx + 1);
        if (isOpen) {
          return `<div class="nf-gallery-card is-unlocked">
            <div class="nf-gallery-thumb">
              <img src="${END_IMG[end.id] ?? FIGMA_ASSETS.end_1}" alt="${escHtml(end.judul)}" />
              <div style="position:absolute;left:10px;top:10px;padding:3px 10px;border-radius:999px;background:#ffb51f;color:#2c1b04;font-size:11px;font-weight:700;border:2px solid #7a2f1f">Ending ${escHtml(num)}</div>
            </div>
            <div style="padding:14px 16px 16px;display:flex;flex-direction:column;flex:1">
              <div style="font-family:var(--nf-font-display);font-size:18px;font-weight:600;color:#fff;margin-bottom:6px">${escHtml(end.judul)}</div>
              <div style="font-size:12.5px;line-height:1.45;color:#dbe4ff;margin-bottom:14px">${escHtml(end.teks ?? '')}</div>
              <div style="margin-top:auto">
                <button class="nf-btn-teal" style="width:100%;height:42px;font-size:16px" data-open-end="${escHtml(end.id)}">Lihat ending</button>
              </div>
            </div>
          </div>`;
        }
        return `<div class="nf-gallery-card">
          <div class="nf-gallery-thumb">
            <div class="nf-gallery-lock">
              <svg width="26" height="28" viewBox="0 0 26 28" fill="none" aria-hidden="true">
                <rect x="4" y="12" width="18" height="13" rx="3" fill="#a79bff" fill-opacity="0.3" stroke="#c9c3ee" stroke-width="2.2"/>
                <path d="M8 12V8a5 5 0 0 1 10 0v4" stroke="#c9c3ee" stroke-width="2.2" stroke-linecap="round"/>
                <circle cx="13" cy="18.5" r="2" fill="#ffe680"/>
              </svg>
            </div>
            <div style="position:absolute;left:10px;top:10px;padding:3px 10px;border-radius:999px;background:rgba(20,12,76,0.75);color:#c9c3ee;font-size:11px;font-weight:700;border:1.5px solid rgba(167,155,255,0.4)">Ending ${escHtml(num)}</div>
          </div>
          <div style="padding:14px 16px 16px;display:flex;flex-direction:column;flex:1">
            <div style="font-family:var(--nf-font-display);font-size:18px;font-weight:600;color:#c9c3ee;margin-bottom:6px">Belum terbuka</div>
            <div style="font-size:12.5px;line-height:1.45;color:#a5a0d8">Mainkan dan ambil keputusan berbeda selama minggu Naomi untuk membuka ending ini.</div>
          </div>
        </div>`;
      })
      .join('');

    const stage = drawScreen(
      `${renderBgImg(FIGMA_ASSETS.bg_menu)}<div class="nf-dim"></div>
      <div class="nf-panel-gold" style="left:110px;top:104px;width:1060px;height:520px;padding:36px 34px 24px;display:flex;flex-direction:column">
        <div class="nf-ribbon-purple">Galeri Ending</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <div style="font-family:var(--nf-font-display);font-size:24px;font-weight:600">Koleksi ending minggu Naomi</div>
          <div style="padding:5px 14px;border-radius:999px;background:rgba(20,12,76,0.5);border:2px solid #7a6bf5;font-size:13px;font-weight:700;color:#ffd23e">${unlockedCount} dari ${gameData.ending.length} terbuka</div>
        </div>
        <div style="display:flex;gap:18px;flex:1;min-height:0">${cardsHtml}</div>
        <div style="text-align:right;padding-top:16px"><button class="nf-btn-blue" style="width:160px;height:48px;font-size:17px" data-act="back">Kembali</button></div>
      </div>`,
      'GaleriEnding',
    );

    stage.querySelectorAll<HTMLButtonElement>('[data-open-end]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const endId = btn.dataset.openEnd;
        const found = gameData.ending.find((e) => e.id === endId);
        if (!found) return;
        audioManager.playSfx(this, 'g2_sfx_klik', 'click');
        stopOtherScenes(this.game, 'EndingScene');
        this.scene.start('EndingScene', {
          targetId: found.id,
          data: found,
          previewOnly: true,
        });
      });
    });

    stage.querySelector('[data-act="back"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderMenu();
    });
  }

  private renderCara(): void {
    const items = [
      'Di tiap bab, gerakkan Naomi atau klik penanda objek untuk memeriksanya. Tanda seru (!) wajib diperiksa dulu.',
      'Pilih satu dari tiga keputusan. Tiap pilihan mengubah lima indikator Naomi di pojok kanan atas.',
      'Beberapa pilihan terkunci kalau syaratnya belum terpenuhi.',
      'Di akhir minggu, nilai indikator menentukan ending Naomi.',
    ];

    const stage = drawScreen(
      `${renderBgImg(FIGMA_ASSETS.bg_menu)}<div class="nf-dim"></div>
      <div class="nf-panel-gold" style="left:230px;top:110px;width:820px;padding:34px 40px 30px">
        <div class="nf-ribbon-purple">Cara Bermain</div>
        <div style="font-family:var(--nf-font-display);font-size:28px;font-weight:600;margin:18px 0 18px">Bantu Naomi selama satu minggu</div>
        ${items
          .map(
            (t, i) =>
              `<div style="display:flex;gap:14px;align-items:center;margin-bottom:14px;font-size:16px;line-height:1.45"><span style="width:34px;height:34px;border-radius:10px;background:linear-gradient(180deg,#ffd84a,#ffb21f);border:2.5px solid #c8641b;color:#2c1b04;font-family:var(--nf-font-display);font-weight:700;display:flex;align-items:center;justify-content:center;flex:none">${i + 1}</span><span>${t}</span></div>`,
          )
          .join('')}
        <div style="text-align:right;margin-top:14px"><button class="nf-btn-teal" data-act="back">Kembali</button></div>
      </div>`,
      'CaraBermain',
    );

    stage.querySelector('[data-act="back"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderMenu();
    });
  }

  private renderAtur(): void {
    const current = audioManager.getSettings();
    const stage = drawScreen(
      `${renderBgImg(FIGMA_ASSETS.bg_menu)}<div class="nf-dim"></div>
      <div class="nf-panel-gold" style="left:340px;top:170px;width:600px;padding:38px 40px 30px">
        <div class="nf-ribbon-purple">Pengaturan</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:22px 0 16px;font-size:17px;font-weight:600">
          <span>Suara gim (BGM &amp; SFX)</span>
          <button class="nf-btn-blue" style="height:44px;font-size:16px" data-act="mute">${current.muted ? 'Mati' : 'Aktif'}</button>
        </div>
        <div style="font-size:14px;opacity:.85;line-height:1.5">Volume: <b id="nf-vol-lbl">${Math.round(current.volume * 100)}%</b></div>
        <input type="range" min="0" max="100" value="${Math.round(current.volume * 100)}" id="nf-vol-rng" style="width:100%;margin-top:8px" />
        <div style="text-align:right;margin-top:26px"><button class="nf-btn-teal" data-act="back">Kembali</button></div>
      </div>`,
      'Pengaturan',
    );

    stage.querySelector('[data-act="mute"]')?.addEventListener('click', (e) => {
      const next = !audioManager.getSettings().muted;
      audioManager.setMuted(next);
      (e.currentTarget as HTMLButtonElement).textContent = next ? 'Mati' : 'Aktif';
    });
    const rng = stage.querySelector<HTMLInputElement>('#nf-vol-rng');
    const lbl = stage.querySelector<HTMLElement>('#nf-vol-lbl');
    rng?.addEventListener('input', () => {
      audioManager.setVolume(Number(rng.value) / 100);
      if (lbl) lbl.textContent = `${rng.value}%`;
    });
    stage.querySelector('[data-act="back"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderMenu();
    });
  }
}
