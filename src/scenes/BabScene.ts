import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { FIGMA_ASSETS } from '../systems/figmaAssets.ts';
import { goToTarget, persistCurrentState } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import {
  computeActualDelta,
  drawScreen,
  escHtml,
  getUiStage,
  hasSyaratCondition,
  openPauseOverlay,
  renderBgImg,
  renderChapHtml,
  renderChipsHtml,
  renderHudHtml,
  renderPauseBtnHtml,
} from '../systems/ui.ts';
import type {
  BabData,
  GameData,
  ObjekBab,
  PilihanKeputusan,
} from '../types/index.ts';

interface BabSceneInitData {
  targetId?: string;
  fromQa?: boolean;
  data?: BabData;
}

const BG_BY_TEMA: Record<string, string> = {
  kamar: FIGMA_ASSETS.bg_kamar,
  kelas: FIGMA_ASSETS.bg_kelas,
  publik: FIGMA_ASSETS.bg_ruang_publik,
  ulangan: FIGMA_ASSETS.bg_kelas_ulangan,
};

const NAOMI_SPRITE_BY_TEMA: Record<string, string> = {
  kamar: FIGMA_ASSETS.sprite_naomi_kamar,
  kelas: FIGMA_ASSETS.sprite_naomi_kelas,
  publik: FIGMA_ASSETS.sprite_naomi_publik,
  ulangan: FIGMA_ASSETS.sprite_naomi_ulangan,
};

const NAOMI_START_BY_TEMA: Record<string, { x: number; y: number; size: number }> = {
  kamar: { x: 960, y: 580, size: 320 },
  kelas: { x: 470, y: 590, size: 300 },
  publik: { x: 475, y: 560, size: 270 },
  ulangan: { x: 260, y: 600, size: 330 },
};

const POR_BY_NAME: Record<string, string> = {
  naomi: FIGMA_ASSETS.por_naomi,
  mika: FIGMA_ASSETS.por_mika,
  kenji: FIGMA_ASSETS.por_kenji,
  sachi: FIGMA_ASSETS.por_sachi,
};

const OBJ_ICON_BY_ID: Record<string, string> = {
  b1_obj_meja: FIGMA_ASSETS.obj_meja_belajar,
  b1_obj_hp: FIGMA_ASSETS.obj_hp_icon,
  b1_obj_laptop: FIGMA_ASSETS.obj_laptop,
  b1_obj_jam: FIGMA_ASSETS.obj_jam_dinding,
  b1_obj_kasur: FIGMA_ASSETS.obj_kasur,
  b2_obj_kuis: FIGMA_ASSETS.obj_kertas_kuis,
  b2_obj_hp: FIGMA_ASSETS.obj_hp_icon,
  b2_obj_papan: FIGMA_ASSETS.obj_papan_pengumuman,
  b2_obj_buku: FIGMA_ASSETS.obj_buku_catatan,
  b3_obj_dompet: FIGMA_ASSETS.obj_dompet,
  b3_obj_etalase: FIGMA_ASSETS.obj_etalase_tas,
  b3_obj_sepatu: FIGMA_ASSETS.obj_toko_sepatu,
  b3_obj_kafe: FIGMA_ASSETS.obj_kafe,
  b4_obj_meja: FIGMA_ASSETS.obj_meja_belajar,
  b4_obj_hp: FIGMA_ASSETS.obj_hp_icon,
  b4_obj_jendela: FIGMA_ASSETS.obj_jendela,
  b4_obj_jam: FIGMA_ASSETS.obj_jam_dinding,
};

export class BabScene extends Phaser.Scene {
  private bab!: BabData;
  private gameData!: GameData;
  private seen = new Set<string>();
  private lastDelta: Record<string, number> = {};
  private mode: 'explore' | 'obj' | 'kep' | 'akibat' = 'explore';
  private paused = false;
  private closePauseOverlay: (() => void) | null = null;
  private entryIndikator: Record<string, number> = {};
  private entryFlag: Record<string, boolean> = {};
  private naomiX = 960;
  private naomiY = 580;
  private naomiFacing = 1;
  private walkPhase = 0;
  private touchDir = { x: 0, y: 0 };
  private keysDown = new Set<string>();
  private keyDownFn: ((e: KeyboardEvent) => void) | null = null;
  private keyUpFn: ((e: KeyboardEvent) => void) | null = null;

  constructor() {
    super('BabScene');
  }

  init(initData?: BabSceneInitData): void {
    const bab1 = this.cache.json.get('bab1') as BabData;
    this.bab = initData?.data ?? bab1;
    this.gameData = this.cache.json.get('game') as GameData;
    this.seen = new Set<string>();
    this.lastDelta = {};
    this.mode = 'explore';
    this.paused = false;
    this.closePauseOverlay = null;
    const snap = getGameState()?.getSnapshot();
    this.entryIndikator = snap ? { ...snap.indikator } : {};
    this.entryFlag = snap ? { ...snap.flag } : {};
    const start = NAOMI_START_BY_TEMA[this.bab.tema ?? 'kamar'] ?? NAOMI_START_BY_TEMA.kamar;
    this.naomiX = start.x;
    this.naomiY = start.y;
    this.naomiFacing = this.bab.tema === 'kamar' ? -1 : 1;
    this.touchDir = { x: 0, y: 0 };
    this.keysDown.clear();
  }

  create(): void {
    const state = getGameState();
    state?.setPosisi({ tipe: 'bab', id: this.bab.id }, 'bab_start');
    persistCurrentState();

    audioManager.playBgm(
      this,
      this.bab.tema === 'kamar'
        ? 'g2_bgm_rumah'
        : this.bab.tema === 'publik'
          ? 'g2_bgm_ruang_publik'
          : 'g2_bgm_sekolah',
    );

    this.keyDownFn = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.togglePause();
        return;
      }
      if (this.paused) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        this.keysDown.add(k);
      }
    };
    this.keyUpFn = (e: KeyboardEvent) => {
      this.keysDown.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', this.keyDownFn);
    window.addEventListener('keyup', this.keyUpFn);

    const cleanup = () => {
      if (this.keyDownFn) window.removeEventListener('keydown', this.keyDownFn);
      if (this.keyUpFn) window.removeEventListener('keyup', this.keyUpFn);
      this.keyDownFn = null;
      this.keyUpFn = null;
      this.keysDown.clear();
      this.closePauseOverlay?.();
      this.closePauseOverlay = null;
      this.paused = false;
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);

    this.renderBab();
  }

  private bindPause(stage: HTMLDivElement): void {
    stage.querySelector('[data-act="pause"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.togglePause();
    });
  }

  private togglePause(): void {
    if (this.paused) {
      this.closePauseOverlay?.();
      this.closePauseOverlay = null;
      this.paused = false;
      return;
    }
    this.paused = true;
    this.touchDir = { x: 0, y: 0 };
    this.keysDown.clear();
    const babTitle = this.bab.judul ?? this.bab.lokasi ?? this.bab.id;
    const label = this.bab.nomor ? `Bab ${this.bab.nomor}: ${babTitle}` : babTitle;
    this.closePauseOverlay = openPauseOverlay(getUiStage(), label, {
      onClick: () => audioManager.playSfx(this, 'g2_sfx_klik', 'click'),
      onResume: () => {
        this.closePauseOverlay = null;
        this.paused = false;
      },
      onRestart: () => {
        this.closePauseOverlay = null;
        this.paused = false;
        const state = getGameState();
        if (state) {
          for (const [k, v] of Object.entries(this.entryIndikator)) {
            state.setIndikator(k, v, 'bab_restart');
          }
          for (const k of Object.keys(state.getSnapshot().flag)) {
            if (!(k in this.entryFlag)) state.hapusFlag(k, 'bab_restart');
          }
          for (const [k, v] of Object.entries(this.entryFlag)) {
            state.setFlag(k, Boolean(v), 'bab_restart');
          }
          persistCurrentState();
        }
        goToTarget(this, this.bab.id);
      },
      onMenu: () => {
        this.closePauseOverlay = null;
        this.paused = false;
        persistCurrentState();
        goToTarget(this, 'menu');
      },
    });
  }

  update(_time: number, delta: number): void {
    if (this.mode !== 'explore' || this.paused) return;
    let dx = this.touchDir.x;
    let dy = this.touchDir.y;
    if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) dx -= 1;
    if (this.keysDown.has('d') || this.keysDown.has('arrowright')) dx += 1;
    if (this.keysDown.has('w') || this.keysDown.has('arrowup')) dy -= 1;
    if (this.keysDown.has('s') || this.keysDown.has('arrowdown')) dy += 1;

    const len = Math.hypot(dx, dy);
    if (len < 0.01) return;

    const dt = delta / 1000;
    const speed = 240;
    const vx = (dx / len) * speed;
    const vy = (dy / len) * speed;

    this.naomiX = Phaser.Math.Clamp(this.naomiX + vx * dt, 150, 1130);
    this.naomiY = Phaser.Math.Clamp(this.naomiY + vy * dt, 350, 660);
    if (Math.abs(vx) > 2) this.naomiFacing = vx < 0 ? -1 : 1;
    this.walkPhase += dt * 12;

    const el = document.getElementById('nf-naomi-sprite');
    if (el) {
      const cfg = NAOMI_START_BY_TEMA[this.bab.tema ?? 'kamar'] ?? NAOMI_START_BY_TEMA.kamar;
      const bob = Math.abs(Math.sin(this.walkPhase)) * 6;
      el.style.left = `${this.naomiX - cfg.size / 2}px`;
      el.style.top = `${this.naomiY - cfg.size - bob}px`;
      el.style.transform = `scaleX(${this.naomiFacing})`;
    }
  }

  private bgSrc(): string {
    return BG_BY_TEMA[this.bab.tema ?? 'kamar'] ?? FIGMA_ASSETS.bg_kamar;
  }

  private npcHtml(): string {
    const tema = this.bab.tema ?? 'kamar';
    if (tema === 'kelas') {
      return `<img class="nf-char-sprite" src="${FIGMA_ASSETS.sprite_kenji_kelas}" alt="Kenji" style="left:747px;top:219px;width:334px;height:334px" />`;
    }
    if (tema === 'publik') {
      return `<img class="nf-char-sprite" src="${FIGMA_ASSETS.sprite_sachi_publik}" alt="Sachi" style="left:656px;top:278px;width:288px;height:288px" />`;
    }
    if (tema === 'ulangan') {
      return `<img class="nf-char-sprite" src="${FIGMA_ASSETS.sprite_kenji_ulangan}" alt="Kenji" style="left:772px;top:194px;width:392px;height:392px" />`;
    }
    return '';
  }

  private renderBab(): void {
    this.mode = 'explore';
    const tema = this.bab.tema ?? 'kamar';
    const cfg = NAOMI_START_BY_TEMA[tema] ?? NAOMI_START_BY_TEMA.kamar;
    const naomiSrc = NAOMI_SPRITE_BY_TEMA[tema] ?? FIGMA_ASSETS.sprite_naomi_kamar;
    const need = this.bab.objek.filter((o) => o.wajib && !this.seen.has(o.id));

    const hotspotsHtml = this.bab.objek
      .map((o, i) => {
        const isDone = this.seen.has(o.id);
        const isReq = o.wajib && !isDone;
        const x = o.posisi?.x ?? 640;
        const y = o.posisi?.y ?? 360;
        const iconUrl = isReq ? FIGMA_ASSETS.hotspot_req : FIGMA_ASSETS.hotspot_opt;
        const shakeHtml =
          isReq && o.nama === 'HP'
            ? `<img class="nf-hotspot-shake" src="${FIGMA_ASSETS.hotspot_req_shake}" alt="" />`
            : '';
        return `<button class="nf-hotspot${isDone ? ' is-done' : ''}" style="left:${x}px;top:${y}px" data-obj="${i}" aria-label="Periksa ${escHtml(o.nama)}">
          <span class="nf-hotspot-icon-wrap">${shakeHtml}<img src="${iconUrl}" alt="" /></span>
          <span class="nf-hotspot-label">${isDone ? '✓ ' : ''}${escHtml(o.nama)}</span>
        </button>`;
      })
      .join('');

    const hintInner = need.length
      ? `<img src="${FIGMA_ASSETS.icon_hint}" alt="" style="width:28px;height:28px;object-fit:contain" /><span>Periksa ${need.map((o) => `<span style="color:#ffd23e">${escHtml(o.nama)}</span>`).join(' dan ')} dulu</span>`
      : `<img src="${FIGMA_ASSETS.icon_hint}" alt="" style="width:28px;height:28px;object-fit:contain" /><span>Objek wajib sudah diperiksa.</span><button class="nf-btn-teal" style="height:38px;font-size:15px;padding:0 18px" data-act="kep">Ambil keputusan</button>`;

    const stage = drawScreen(
      `${renderBgImg(this.bgSrc())}
      ${this.npcHtml()}
      <img id="nf-naomi-sprite" class="nf-char-sprite" src="${naomiSrc}" alt="Naomi" style="left:${this.naomiX - cfg.size / 2}px;top:${this.naomiY - cfg.size}px;width:${cfg.size}px;height:${cfg.size}px;transform:scaleX(${this.naomiFacing})" />
      ${hotspotsHtml}
      ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
      ${renderPauseBtnHtml()}
      ${renderHudHtml(this.gameData, this.lastDelta)}
      <div class="nf-dpad-img-wrap">
        <img src="${FIGMA_ASSETS.dpad}" alt="D-pad" style="width:100%;height:100%;object-fit:contain;pointer-events:none" />
        <button class="nf-dpad-hit" style="left:45px;top:0" data-dir="0,-1" aria-label="Atas"></button>
        <button class="nf-dpad-hit" style="left:45px;top:92px" data-dir="0,1" aria-label="Bawah"></button>
        <button class="nf-dpad-hit" style="left:0;top:46px" data-dir="-1,0" aria-label="Kiri"></button>
        <button class="nf-dpad-hit" style="left:90px;top:46px" data-dir="1,0" aria-label="Kanan"></button>
      </div>
      <div class="nf-wasd">
        <div></div><img src="${FIGMA_ASSETS.key_w}" alt="W" /><div></div>
        <img src="${FIGMA_ASSETS.key_a}" alt="A" /><img src="${FIGMA_ASSETS.key_s}" alt="S" /><img src="${FIGMA_ASSETS.key_d}" alt="D" />
      </div>
      <div class="nf-hint-pill">${hintInner}</div>`,
      this.bab.id,
    );

    this.lastDelta = {};

    stage.querySelectorAll<HTMLButtonElement>('[data-obj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.obj);
        const obj = this.bab.objek[idx];
        if (obj) this.inspectObject(obj);
      });
    });

    stage.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach((btn) => {
      const [dx, dy] = (btn.dataset.dir ?? '0,0').split(',').map(Number);
      const start = (e: Event) => {
        e.preventDefault();
        this.touchDir = { x: dx, y: dy };
      };
      const stop = () => {
        this.touchDir = { x: 0, y: 0 };
      };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointerleave', stop);
      btn.addEventListener('pointercancel', stop);
    });

    stage.querySelector('[data-act="kep"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderKep();
    });
    this.bindPause(stage);
  }

  private inspectObject(obj: ObjekBab): void {
    this.mode = 'obj';
    this.touchDir = { x: 0, y: 0 };
    audioManager.playSfx(this, 'g2_sfx_notif', 'notif');

    const state = getGameState();
    let delta: Record<string, number> = {};
    if (!this.seen.has(obj.id)) {
      this.seen.add(obj.id);
      if (state && obj.efek) {
        const before = { ...state.getSnapshot().indikator };
        state.terapkanEfek(obj.efek, obj.id);
        const after = state.getSnapshot().indikator;
        delta = computeActualDelta(before, after, obj.efek);
        this.lastDelta = delta;
        persistCurrentState();
      }
    }

    const chgHtml =
      Object.keys(delta).length > 0
        ? `<div style="margin-top:14px">${renderChipsHtml(this.gameData, delta)}</div>`
        : '';

    const isChar = obj.nama === 'Kenji' || obj.nama === 'Sachi';
    const objIcon = OBJ_ICON_BY_ID[obj.id] ?? (obj.nama === 'HP' ? FIGMA_ASSETS.obj_hp_icon : '');
    const mediaHtml = isChar
      ? `<img src="${POR_BY_NAME[obj.nama.toLowerCase()] ?? ''}" alt="${escHtml(obj.nama)}" style="width:100%;height:100%;object-fit:cover;object-position:top center" />`
      : objIcon
        ? `<img src="${objIcon}" alt="${escHtml(obj.nama)}" style="width:78%;height:78%;object-fit:contain" />`
        : `<div style="font-family:var(--nf-font-display);font-size:26px;font-weight:700;color:#fff;text-align:center;padding:12px">${escHtml(obj.nama)}</div>`;

    const stage = drawScreen(
      `${renderBgImg(this.bgSrc())}
      ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
      ${renderPauseBtnHtml()}
      ${renderHudHtml(this.gameData, delta)}
      <div class="nf-dim"></div>
      <div class="nf-panel-gold" style="left:210px;top:172px;width:860px;height:336px;padding:28px 34px;display:flex;gap:30px;align-items:center">
        <div class="nf-portrait-frame" style="position:relative;width:260px;height:260px;flex:none;display:flex;align-items:center;justify-content:center">${mediaHtml}</div>
        <div style="flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-start;padding-top:4px">
          <div style="font-size:13px;font-weight:700;letter-spacing:1.2px;color:#ffd23e">${isChar ? 'DIALOG TOKOH' : 'OBJEK DIPERIKSA'}</div>
          <div style="font-family:var(--nf-font-display);font-size:32px;font-weight:700;margin:4px 0 10px">${escHtml(obj.nama)}</div>
          <div style="font-size:19px;line-height:1.5;color:#f1f5ff">${escHtml(obj.teks)}</div>
          ${chgHtml}
          <div style="margin-top:auto;text-align:right"><button class="nf-btn-teal" style="width:154px;height:52px" data-act="close">Tutup</button></div>
        </div>
      </div>`,
      obj.id,
    );

    stage.querySelector('[data-act="close"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderBab();
    });
    this.bindPause(stage);
  }

  private renderKep(): void {
    this.mode = 'kep';
    const kep = this.bab.keputusan;
    const state = getGameState();
    const porSrc = POR_BY_NAME[(kep.pembicara ?? 'naomi').toLowerCase()] ?? FIGMA_ASSETS.por_naomi;

    const opts = kep.pilihan.map((o, i) => {
      const locked =
        Boolean(state) &&
        hasSyaratCondition(o.syaratTerkunci) &&
        state!.cekSyarat(o.syaratTerkunci!);
      return { o, i, lk: locked ? (o.alasanTerkunci ?? 'Terkunci') : '' };
    });

    let stage: HTMLDivElement;

    if (kep.modeHp) {
      const optsHtml = opts
        .map(
          ({ o, i, lk }) =>
            `<button class="nf-choice-opt ${lk ? 'lock' : ''}" data-pick="${i}" ${lk ? 'aria-disabled="true"' : ''} style="font-size:13.5px;padding:10px 12px 12px;margin-bottom:9px">
              <span class="ltr" style="width:30px;height:30px;font-size:15px">${escHtml(o.label ?? String.fromCharCode(65 + i))}</span>
              <span style="flex:1">${escHtml(o.teks)}${lk ? `<br/><span style="color:#ffd23e;font-size:11px">Terkunci: ${escHtml(lk)}</span>` : ''}</span>
            </button>`,
        )
        .join('');

      stage = drawScreen(
        `${renderBgImg(this.bgSrc())}
        ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
        ${renderPauseBtnHtml()}
        ${renderHudHtml(this.gameData)}
        <div class="nf-dim"></div>
        <div class="nf-phone-shell">
          <div class="nf-phone-screen">
            <div class="nf-phone-head">
              <img src="${FIGMA_ASSETS.icon_back}" alt="" style="width:24px;height:24px;object-fit:contain" />
              <img src="${porSrc}" alt="${escHtml(kep.pembicara ?? 'Mika')}" style="width:44px;height:44px;border-radius:10px;border:2px solid #fff;object-fit:cover;object-position:top center;background:#6fc4ff" />
              <span style="font-family:var(--nf-font-display);font-size:20px;font-weight:600">${escHtml(kep.pembicara ?? 'Mika')}</span>
            </div>
            <div style="padding:16px;flex:1;overflow-y:auto">
              <div class="nf-chat-bubble-in">Naomiii, live streaming-nya udah mulai!</div>
              <div class="nf-chat-bubble-in">Nonton bareng yuk, semua udah join</div>
              <div style="font-size:13px;font-weight:700;color:#2b3cb8;margin:14px 2px 10px">Balas ${escHtml(kep.pembicara ?? 'Mika')}:</div>
              ${optsHtml}
            </div>
          </div>
        </div>`,
        kep.id,
      );
    } else {
      const optsHtml = opts
        .map(
          ({ o, i, lk }) =>
            `<button class="nf-choice-opt ${lk ? 'lock' : ''}" data-pick="${i}" ${lk ? 'aria-disabled="true"' : ''}>
              <span class="ltr">${escHtml(o.label ?? String.fromCharCode(65 + i))}</span>
              <span style="flex:1">${escHtml(o.teks)}</span>
              ${lk ? `<span style="font-size:12px;font-weight:700;color:#ffd23e;white-space:nowrap">${escHtml(lk)}</span>` : ''}
            </button>`,
        )
        .join('');

      stage = drawScreen(
        `${renderBgImg(this.bgSrc())}
        ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
        ${renderPauseBtnHtml()}
        ${renderHudHtml(this.gameData)}
        <div class="nf-dim"></div>
        <div class="nf-portrait-frame" style="left:66px;top:210px;width:258px;height:356px">
          <img src="${porSrc}" alt="${escHtml(kep.pembicara ?? '')}" />
        </div>
        <div class="nf-panel-gold" style="left:350px;top:210px;width:864px;padding:38px 34px 24px">
          <div class="nf-ribbon-purple">Keputusan</div>
          <div style="font-family:var(--nf-font-display);font-size:23px;font-weight:600;margin-bottom:20px">${escHtml(kep.pertanyaan ?? '')}</div>
          ${optsHtml}
        </div>`,
        kep.id,
      );
    }

    stage.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.pick);
        const picked = opts[idx];
        if (!picked || picked.lk) return;
        audioManager.playSfx(this, 'g2_sfx_pilih', 'choice');
        this.renderAkibat(picked.o);
      });
    });
    this.bindPause(stage);
  }

  private renderAkibat(pil: PilihanKeputusan): void {
    this.mode = 'akibat';
    const state = getGameState();
    let delta: Record<string, number> = {};
    if (state) {
      const before = { ...state.getSnapshot().indikator };
      state.terapkanEfek(pil.efek, pil.id);
      const after = state.getSnapshot().indikator;
      delta = computeActualDelta(before, after, pil.efek);
      persistCurrentState();
    }

    const otherKey = (this.bab.keputusan.pembicara ?? 'mika').toLowerCase();
    const otherPor = POR_BY_NAME[otherKey] ?? FIGMA_ASSETS.por_mika;
    const flagHtml = pil.efek.flag?.belajar_bareng
      ? `<div style="display:flex;align-items:center;gap:10px;font-size:15px;color:#ffd23e;font-weight:700"><img src="${FIGMA_ASSETS.ribbon_star}" alt="" style="width:32px;height:35px;object-fit:contain;flex:none" /><span>Janji belajar bareng tersimpan</span></div>`
      : '<div></div>';

    const stage = drawScreen(
      `${renderBgImg(this.bgSrc())}
      ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
      ${renderPauseBtnHtml()}
      ${renderHudHtml(this.gameData, delta)}
      <div class="nf-dim"></div>
      <div class="nf-portrait-frame" style="left:68px;top:200px;width:262px;height:336px">
        <img src="${FIGMA_ASSETS.por_naomi}" alt="Naomi" />
      </div>
      <div class="nf-portrait-frame" style="right:56px;top:200px;width:262px;height:336px">
        <img src="${otherPor}" alt="${escHtml(this.bab.keputusan.pembicara ?? '')}" />
      </div>
      <div class="nf-panel-gold" style="left:344px;top:224px;width:596px;min-height:292px;padding:42px 32px 24px;display:flex;flex-direction:column">
        <div class="nf-ribbon-purple">Yang terjadi</div>
        <div style="font-size:20px;font-weight:600;line-height:1.48;margin-bottom:20px">${escHtml(pil.reaksi)}</div>
        <div>${renderChipsHtml(this.gameData, delta)}</div>
        <div style="margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:16px;padding-top:16px">
          ${flagHtml}
          <button class="nf-btn-teal" style="width:154px;height:52px;flex:none" data-act="next">Lanjut</button>
        </div>
      </div>`,
      pil.id,
    );

    stage.querySelector('[data-act="next"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      const next =
        pil.lanjutKe ?? this.bab.keputusan.lanjutKe ?? this.bab.lanjutKe ?? 'ending';
      goToTarget(this, next);
    });
    this.bindPause(stage);
  }
}
