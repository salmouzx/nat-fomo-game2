import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { FIGMA_ASSETS } from '../systems/figmaAssets.ts';
import { goToTarget } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import { clearProgress } from '../systems/storage.ts';
import { drawScreen, renderBgImg } from '../systems/ui.ts';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenuScene');
  }

  create(): void {
    const state = getGameState();
    state?.setPosisi({ tipe: 'menu', id: 'MainMenuScene' }, 'menu');
    audioManager.playBgm(this, 'g2_bgm_menu');
    this.renderMenu();
  }

  private renderMenu(): void {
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

      <div class="nf-panel-gold" style="left:66px;top:350px;width:628px;height:184px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px 28px 20px;gap:14px">
        <div style="text-align:center">
          <div style="font-size:12px;font-weight:700;letter-spacing:1.4px;color:#ffd23e">GIM EDUKASI · TRACK A</div>
          <div style="font-family:var(--nf-font-display);font-size:18px;font-weight:600;color:#fff;margin-top:3px">Naomi's Attention Training to Fight FOMO</div>
        </div>
        <div style="display:flex;gap:12px;align-items:center">
          <button class="nf-btn-teal" style="width:186px;height:56px" data-act="mulai">Mulai</button>
          <button class="nf-btn-blue" style="width:186px;height:56px" data-act="cara">Cara Bermain</button>
          <button class="nf-btn-blue" style="width:186px;height:56px" data-act="atur">Pengaturan</button>
        </div>
      </div>`,
      'MainMenuScene',
    );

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
    stage.querySelector('[data-act="atur"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderAtur();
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
