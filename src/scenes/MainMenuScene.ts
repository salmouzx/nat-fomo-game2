import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { goToTarget } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import { clearProgress } from '../systems/storage.ts';
import { drawDummyScreen, renderBgImg } from '../systems/ui.ts';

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
    const bubbles: Array<[string, string, string, number, number, number]> = [
      ['Kenji', 'Aku dapat 95! Kamu berapa?', '#3b82f6', 110, 170, -3],
      ['Mika', 'Liat deh, lagi viral banget!', '#ec4899', 150, 260, 2],
      ['Sachi', 'Tas ini tinggal 3, ayo beli!', '#f59e0b', 930, 180, 3],
      ['Promo', 'Flash sale 70%, hanya 1 jam!', '#10b981', 890, 270, -2],
    ];

    const bubblesHtml = bubbles
      .map(
        ([w, t, c, x, y, r]) =>
          `<div style="position:absolute;left:${x}px;top:${y}px;transform:rotate(${r}deg);background:rgba(255,255,255,.14);border:1.5px solid rgba(255,255,255,.35);border-radius:14px;padding:9px 13px;font-size:13px;display:flex;gap:10px;align-items:center"><span class="nf-ic" style="width:28px;height:28px;border-radius:9px;background:${c}"></span><div><b style="display:block;font-size:12px;color:#fcd34d">${w}</b>${t}</div></div>`,
      )
      .join('');

    const stage = drawDummyScreen(
      `${renderBgImg('op_01')}<div class="nf-dim" style="background:rgba(20,8,45,.35)"></div>
      ${bubblesHtml}
      <div class="nf-panel" style="left:310px;bottom:64px;width:660px;padding:30px 40px 34px;text-align:center">
        <div class="nf-kick">GIM EDUKASI · TRACK A</div>
        <div style="font-size:78px;font-weight:900;line-height:1;margin:6px 0 4px">NAT-<span style="color:#fcd34d">FOMO</span></div>
        <div style="font-size:17px;opacity:.9;margin-bottom:22px">Naomi's Attention Training to Fight FOMO</div>
        <div style="display:flex;gap:12px;justify-content:center">
          <button class="nf-btn y" style="min-width:210px;font-size:21px" data-act="mulai">Mulai</button>
          <button class="nf-btn o" data-act="cara">Cara Bermain</button>
          <button class="nf-btn o" data-act="atur">Pengaturan</button>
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
      'Di tiap bab, klik objek bernomor untuk memeriksanya. Objek bertanda Wajib harus diperiksa dulu.',
      'Pilih satu dari tiga keputusan. Tiap pilihan mengubah lima indikator Naomi di pojok kanan atas.',
      'Beberapa pilihan terkunci kalau syaratnya belum terpenuhi.',
      'Di akhir minggu, nilai indikator menentukan ending Naomi.',
    ];

    const stage = drawDummyScreen(
      `<div class="nf-panel" style="left:240px;top:110px;width:800px;padding:34px 40px">
        <div class="nf-kick">CARA BERMAIN</div>
        <div style="font-size:30px;font-weight:900;margin:6px 0 16px">Bantu Naomi selama satu minggu</div>
        ${items
          .map(
            (t, i) =>
              `<div style="display:flex;gap:14px;margin-bottom:12px;font-size:17px;line-height:1.45"><span class="nf-opt" style="width:auto;border:0;padding:0;margin:0"><span class="l">${i + 1}</span></span>${t}</div>`,
          )
          .join('')}
        <div style="text-align:right;margin-top:10px"><button class="nf-btn y" data-act="back">Kembali</button></div>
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
    const stage = drawDummyScreen(
      `<div class="nf-panel" style="left:340px;top:170px;width:600px;padding:34px 40px">
        <div class="nf-kick">PENGATURAN</div>
        <div style="font-size:28px;font-weight:900;margin:6px 0 18px">Suara & Preferensi</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;font-size:16px">
          <span>Suara gim (BGM &amp; SFX)</span>
          <button class="nf-btn o" style="height:38px;font-size:14px" data-act="mute">${current.muted ? 'Mati' : 'Aktif'}</button>
        </div>
        <div style="font-size:14px;opacity:.75;line-height:1.5">Contoh isi lanjutan: volume musik, volume efek suara, dan ukuran teks.</div>
        <div style="text-align:right;margin-top:24px"><button class="nf-btn y" data-act="back">Kembali</button></div>
      </div>`,
      'Pengaturan',
    );

    stage.querySelector('[data-act="mute"]')?.addEventListener('click', (e) => {
      const next = !audioManager.getSettings().muted;
      audioManager.setMuted(next);
      const btn = e.currentTarget as HTMLButtonElement;
      btn.textContent = next ? 'Mati' : 'Aktif';
    });
    stage.querySelector('[data-act="back"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderMenu();
    });
  }
}
