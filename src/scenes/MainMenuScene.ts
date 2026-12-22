import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { goToTarget } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import {
  clearProgress,
  loadProgress,
  loadUnlockedEndings,
} from '../systems/storage.ts';
import { clearUiStage, createQaIdBadge } from '../systems/ui.ts';
import type { GameData } from '../types/index.ts';

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenuScene');
  }

  create(): void {
    const gameData = this.cache.json.get('game') as GameData;
    const state = getGameState();
    state?.setPosisi({ tipe: 'menu', id: 'MainMenuScene' }, 'menu');

    audioManager.playBgm(this, 'g2_bgm_menu');

    const stage = clearUiStage();
    const bg = document.createElement('div');
    bg.className = 'nf-full-bg';

    // Dekorasi notifikasi mengambang mengikuti konsep Menu Opsi D v2
    const bubblesWrap = document.createElement('div');
    bubblesWrap.className = 'nf-menu-bubbles';
    const samples = [
      { name: 'Kenji', text: 'Aku dapat 95! Kamu berapa?', color: '#60a5fa', letter: 'K', left: '9%', top: '21%' },
      { name: 'Mika', text: 'Liat deh, lagi viral banget!', color: '#f472b6', letter: 'M', left: '12%', top: '38%' },
      { name: 'Sachi', text: 'Tas ini tinggal 3, ayo beli!', color: '#fbbf24', letter: 'S', left: '68%', top: '23%' },
      { name: 'Promo', text: 'Flash sale 70%, hanya 1 jam!', color: '#34d399', letter: '%', left: '65%', top: '40%' },
    ];
    for (const s of samples) {
      const b = document.createElement('div');
      b.className = 'nf-float-notif';
      b.style.left = s.left;
      b.style.top = s.top;
      const dot = document.createElement('div');
      dot.className = 'nf-avatar-dot';
      dot.style.background = s.color;
      dot.textContent = s.letter;
      const txtWrap = document.createElement('div');
      const nm = document.createElement('div');
      nm.style.fontWeight = '800';
      nm.style.fontSize = '13px';
      nm.style.color = '#fcd34d';
      nm.textContent = s.name;
      const tx = document.createElement('div');
      tx.style.fontSize = '13px';
      tx.textContent = s.text;
      txtWrap.append(nm, tx);
      b.append(dot, txtWrap);
      bubblesWrap.appendChild(b);
    }

    const card = document.createElement('div');
    card.className = 'nf-menu-card';

    const kick = document.createElement('div');
    kick.className = 'nf-kick';
    kick.textContent = gameData.meta?.labelTrack ?? 'GIM EDUKASI · TRACK A';

    const title = document.createElement('h1');
    title.className = 'nf-menu-title';
    title.innerHTML = 'NAT-<span>FOMO</span>';

    const sub = document.createElement('p');
    sub.className = 'nf-menu-sub';
    sub.textContent =
      gameData.meta?.subjudul ?? "Naomi's Attention Training to Fight FOMO";

    const actions = document.createElement('div');
    actions.className = 'nf-menu-actions';

    const btnMulai = document.createElement('button');
    btnMulai.className = 'nf-btn nf-btn-primary';
    btnMulai.textContent = 'Mulai';
    btnMulai.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      clearProgress();
      state?.reset('mulai_baru');
      goToTarget(this, 'pembuka');
    });
    actions.appendChild(btnMulai);

    const saved = loadProgress();
    if (saved && saved.posisi.tipe !== 'menu' && saved.posisi.tipe !== 'ending') {
      const btnLanjut = document.createElement('button');
      btnLanjut.className = 'nf-btn nf-btn-outline';
      btnLanjut.textContent = 'Lanjutkan';
      btnLanjut.addEventListener('click', () => {
        audioManager.playSfx(this, 'g2_sfx_klik', 'click');
        if (state) {
          state.reset('lanjutkan');
          for (const [id, val] of Object.entries(saved.indikator)) {
            state.setIndikator(id, val, 'localStorage');
          }
          for (const [flagId, val] of Object.entries(saved.flag)) {
            state.setFlag(flagId, val, 'localStorage');
          }
        }
        goToTarget(this, saved.posisi.id);
      });
      actions.appendChild(btnLanjut);
    }

    const btnCara = document.createElement('button');
    btnCara.className = 'nf-btn nf-btn-outline';
    btnCara.textContent = 'Cara Bermain';
    btnCara.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.openModal(stage, 'Cara Bermain', [
        'Gerakkan Naomi memakai tombol Panah / WASD, D-pad di layar sentuh, atau klik langsung lantai dan objek.',
        'Periksa objek bertanda bintang (wajib) di setiap bab untuk membuka keputusan cerita.',
        'Jaga 5 indikator (Attention, Academic, Finance, Well-being, Social) agar tetap seimbang sampai akhir minggu.',
        'Selesaikan 2 mini-game (Notification Triage & Smart Budget Planner) untuk meraih ending terbaik!',
      ]);
    });
    actions.appendChild(btnCara);

    const btnGaleri = document.createElement('button');
    btnGaleri.className = 'nf-btn nf-btn-outline';
    const unlockedCount = loadUnlockedEndings().length;
    btnGaleri.textContent = `Galeri Ending (${unlockedCount}/${gameData.ending.length})`;
    btnGaleri.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.openGalleryModal(stage, gameData);
    });
    actions.appendChild(btnGaleri);

    const btnSetting = document.createElement('button');
    btnSetting.className = 'nf-btn nf-btn-outline';
    btnSetting.textContent = 'Pengaturan';
    btnSetting.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.openSettingsModal(stage);
    });
    actions.appendChild(btnSetting);

    card.append(kick, title, sub, actions);

    const version = document.createElement('div');
    version.className = 'nf-menu-version';
    version.textContent = 'v1.0 · Build Track A · Salma';

    bg.append(bubblesWrap, card, version);
    stage.appendChild(bg);

    const qaBadge = createQaIdBadge('MainMenuScene');
    if (qaBadge) stage.appendChild(qaBadge);
  }

  private openModal(stage: HTMLDivElement, titleText: string, lines: string[]): void {
    const dim = document.createElement('div');
    dim.className = 'nf-dim';
    const panel = document.createElement('div');
    panel.className = 'nf-panel';
    const title = document.createElement('div');
    title.className = 'nf-panel-title';
    title.textContent = titleText;
    const ul = document.createElement('ul');
    ul.style.paddingLeft = '20px';
    ul.style.display = 'flex';
    ul.style.flexDirection = 'column';
    ul.style.gap = '10px';
    ul.style.fontSize = '15px';
    ul.style.lineHeight = '1.5';
    for (const line of lines) {
      const li = document.createElement('li');
      li.textContent = line;
      ul.appendChild(li);
    }
    const footer = document.createElement('div');
    footer.className = 'nf-panel-footer';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'nf-btn nf-btn-primary nf-btn-sm';
    closeBtn.textContent = 'Mengerti';
    closeBtn.addEventListener('click', () => dim.remove());
    footer.appendChild(closeBtn);
    panel.append(title, ul, footer);
    dim.appendChild(panel);
    dim.addEventListener('click', (e) => {
      if (e.target === dim) dim.remove();
    });
    stage.appendChild(dim);
  }

  private openGalleryModal(stage: HTMLDivElement, gameData: GameData): void {
    const unlocked = new Set(loadUnlockedEndings());
    const dim = document.createElement('div');
    dim.className = 'nf-dim';
    const panel = document.createElement('div');
    panel.className = 'nf-panel';
    panel.style.maxWidth = '920px';
    const title = document.createElement('div');
    title.className = 'nf-panel-title';
    title.textContent = 'Galeri Ending';
    const sub = document.createElement('p');
    sub.className = 'nf-panel-body';
    sub.style.fontSize = '14px';
    sub.style.opacity = '0.82';
    sub.textContent = `${unlocked.size} dari ${gameData.ending.length} ending telah dibuka.`;

    const grid = document.createElement('div');
    grid.className = 'nf-gallery-grid';
    for (const ending of gameData.ending) {
      const isOpen = unlocked.has(ending.id);
      const card = document.createElement('div');
      card.className = `nf-gallery-card${isOpen ? ' unlocked' : ''}`;
      const tag = document.createElement('div');
      tag.className = 'nf-kick';
      tag.style.fontSize = '11px';
      tag.textContent = isOpen ? `TERBUKA · ${ending.id}` : `TERKUNCI · ${ending.id}`;
      const h = document.createElement('div');
      h.style.fontSize = '16px';
      h.style.fontWeight = '800';
      h.style.marginTop = '6px';
      h.textContent = isOpen ? ending.judul : '???';
      const p = document.createElement('p');
      p.style.fontSize = '13px';
      p.style.lineHeight = '1.45';
      p.style.marginTop = '8px';
      p.style.opacity = isOpen ? '0.92' : '0.6';
      p.textContent = isOpen
        ? ending.teks ?? ''
        : 'Capai kombinasi indikator yang berbeda di akhir Bab 4 untuk membuka ending ini.';
      card.append(tag, h, p);
      grid.appendChild(card);
    }

    const footer = document.createElement('div');
    footer.className = 'nf-panel-footer';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'nf-btn nf-btn-primary nf-btn-sm';
    closeBtn.textContent = 'Tutup';
    closeBtn.addEventListener('click', () => dim.remove());
    footer.appendChild(closeBtn);
    panel.append(title, sub, grid, footer);
    dim.appendChild(panel);
    dim.addEventListener('click', (e) => {
      if (e.target === dim) dim.remove();
    });
    stage.appendChild(dim);
  }

  private openSettingsModal(stage: HTMLDivElement): void {
    const current = audioManager.getSettings();
    const dim = document.createElement('div');
    dim.className = 'nf-dim';
    const panel = document.createElement('div');
    panel.className = 'nf-panel';
    panel.style.maxWidth = '500px';

    const title = document.createElement('div');
    title.className = 'nf-panel-title';
    title.textContent = 'Pengaturan';

    const rowMute = document.createElement('div');
    rowMute.style.display = 'flex';
    rowMute.style.alignItems = 'center';
    rowMute.style.justifyContent = 'space-between';
    rowMute.style.marginTop = '12px';
    const muteLabel = document.createElement('span');
    muteLabel.textContent = 'Suara Gim (BGM & SFX)';
    muteLabel.style.fontWeight = '700';
    const muteBtn = document.createElement('button');
    muteBtn.className = 'nf-btn nf-btn-outline nf-btn-sm';
    muteBtn.textContent = current.muted ? 'Mati (Mute)' : 'Aktif';
    muteBtn.addEventListener('click', () => {
      const next = !audioManager.getSettings().muted;
      audioManager.setMuted(next);
      muteBtn.textContent = next ? 'Mati (Mute)' : 'Aktif';
    });
    rowMute.append(muteLabel, muteBtn);

    const rowVol = document.createElement('div');
    rowVol.style.marginTop = '16px';
    const volLabel = document.createElement('div');
    volLabel.textContent = `Volume: ${Math.round(current.volume * 100)}%`;
    volLabel.style.fontWeight = '700';
    volLabel.style.marginBottom = '8px';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(Math.round(current.volume * 100));
    slider.style.width = '100%';
    slider.addEventListener('input', () => {
      const v = Number(slider.value) / 100;
      audioManager.setVolume(v);
      volLabel.textContent = `Volume: ${slider.value}%`;
    });
    rowVol.append(volLabel, slider);

    const note = document.createElement('p');
    note.style.marginTop = '16px';
    note.style.fontSize = '12px';
    note.style.opacity = '0.72';
    note.textContent =
      'Berkas MP3 audio dari LD (BGM & SFX) otomatis aktif setelah ditaruh di public/assets/.';

    const footer = document.createElement('div');
    footer.className = 'nf-panel-footer';
    const closeBtn = document.createElement('button');
    closeBtn.className = 'nf-btn nf-btn-primary nf-btn-sm';
    closeBtn.textContent = 'Simpan';
    closeBtn.addEventListener('click', () => dim.remove());
    footer.appendChild(closeBtn);

    panel.append(title, rowMute, rowVol, note, footer);
    dim.appendChild(panel);
    dim.addEventListener('click', (e) => {
      if (e.target === dim) dim.remove();
    });
    stage.appendChild(dim);
  }
}
