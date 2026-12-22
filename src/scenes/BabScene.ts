import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { goToTarget, persistCurrentState } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import {
  computeActualDelta,
  drawDummyScreen,
  DUMMY_IMG,
  escHtml,
  hasSyaratCondition,
  renderBgImg,
  renderChapHtml,
  renderChipsHtml,
  renderHudHtml,
  renderPorImg,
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

const BG_KEY_BY_TEMA: Record<string, string> = {
  kamar: 'bg_kamar',
  kelas: 'bg_kelas',
  publik: 'bg_publik',
  ulangan: 'bg_ulangan',
};

export class BabScene extends Phaser.Scene {
  private bab!: BabData;
  private gameData!: GameData;
  private seen = new Set<string>();
  private lastDelta: Record<string, number> = {};

  constructor() {
    super('BabScene');
  }

  init(initData?: BabSceneInitData): void {
    const bab1 = this.cache.json.get('bab1') as BabData;
    this.bab = initData?.data ?? bab1;
    this.gameData = this.cache.json.get('game') as GameData;
    this.seen = new Set<string>();
    this.lastDelta = {};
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

    this.renderBab();
  }

  private bgKey(): string {
    return BG_KEY_BY_TEMA[this.bab.tema ?? 'kamar'] ?? 'bg_kamar';
  }

  private renderBab(): void {
    const need = this.bab.objek.filter((o) => o.wajib && !this.seen.has(o.id));
    const markersHtml = this.bab.objek
      .map((o, i) => {
        const isDone = this.seen.has(o.id);
        const isReq = o.wajib && !isDone;
        const x = o.posisi?.x ?? 640;
        const y = o.posisi?.y ?? 360;
        return `<button class="nf-mark ${isDone ? 'done' : ''} ${isReq ? 'req' : ''}" style="left:${x}px;top:${y}px" data-obj="${i}" aria-label="Periksa ${escHtml(o.nama)}">${i + 1}</button><div class="nf-tip" style="left:${x + 52}px;top:${y + 11}px">${escHtml(o.nama)}</div>`;
      })
      .join('');

    const hintInner = need.length
      ? `Periksa ${need.map((o) => `<b>${escHtml(o.nama)}</b>`).join(' dan ')} dulu`
      : 'Objek wajib sudah diperiksa.<button class="nf-btn y" style="height:40px;font-size:15px" data-act="kep">Ambil keputusan</button>';

    const stage = drawDummyScreen(
      `${renderBgImg(this.bgKey())}
      ${markersHtml}
      ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
      ${renderHudHtml(this.gameData, this.lastDelta)}
      <div class="nf-hint">${hintInner}</div>`,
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

    stage.querySelector('[data-act="kep"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderKep();
    });
  }

  private inspectObject(obj: ObjekBab): void {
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

    const stage = drawDummyScreen(
      `${renderBgImg(this.bgKey())}
      ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
      ${renderHudHtml(this.gameData, delta)}
      <div class="nf-dim"></div>
      <div class="nf-panel" style="left:220px;top:170px;width:840px;height:340px;padding:30px;display:flex;gap:28px">
        <div class="nf-ph sm" style="position:relative;width:260px;height:280px;flex:none"><b>[Objek: ${escHtml(obj.nama)}]</b>gambar objek</div>
        <div style="flex:1;display:flex;flex-direction:column">
          <div class="nf-kick">OBJEK DIPERIKSA</div>
          <div style="font-size:28px;font-weight:900;margin:4px 0 12px">${escHtml(obj.nama)}</div>
          <div style="font-size:19px;line-height:1.5">${escHtml(obj.teks)}</div>
          ${chgHtml}
          <div style="margin-top:auto;text-align:right"><button class="nf-btn y" data-act="close">Tutup</button></div>
        </div>
      </div>`,
      obj.id,
    );

    stage.querySelector('[data-act="close"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      this.renderBab();
    });
  }

  private renderKep(): void {
    const kep = this.bab.keputusan;
    const state = getGameState();
    const porKey = `por_${(kep.pembicara ?? 'naomi').toLowerCase()}`;

    const opts = kep.pilihan.map((o, i) => {
      const locked =
        Boolean(state) &&
        hasSyaratCondition(o.syaratTerkunci) &&
        state!.cekSyarat(o.syaratTerkunci!);
      return { o, i, lk: locked ? (o.alasanTerkunci ?? 'Terkunci') : '' };
    });

    let stage: HTMLDivElement;

    if (kep.modeHp) {
      const chatBubbles = [
        'Naomiii, live streaming-nya udah mulai!',
        'Nonton bareng yuk, semua udah join',
      ]
        .map(
          (t) =>
            `<div style="background:#fff;border-radius:14px 14px 14px 4px;padding:10px 12px;font-size:14px;width:80%;margin-bottom:8px">${t}</div>`,
        )
        .join('');

      const optsHtml = opts
        .map(
          ({ o, i, lk }) =>
            `<button class="nf-opt" data-pick="${i}" ${lk ? 'aria-disabled="true"' : ''} style="color:${lk ? '#9a8ab0' : '#2b1a4a'};border-color:${lk ? '#b9a9cf' : '#652f8e'};border-style:${lk ? 'dashed' : 'solid'};font-size:14px;padding:9px 12px;cursor:${lk ? 'not-allowed' : 'pointer'}"><b style="color:#652f8e">${escHtml(o.label ?? String.fromCharCode(65 + i))}</b> ${escHtml(o.teks)}${lk ? `<span class="nf-why" style="color:#b07d00">Terkunci: ${escHtml(lk)}</span>` : ''}</button>`,
        )
        .join('');

      stage = drawDummyScreen(
        `${renderBgImg(this.bgKey())}
        ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
        ${renderHudHtml(this.gameData)}
        <div class="nf-dim"></div>
        <div style="position:absolute;left:400px;top:96px;width:480px;height:600px;border-radius:44px;background:#1b1033;padding:12px">
          <div style="width:100%;height:100%;border-radius:34px;background:#f6f1fb;color:#2b1a4a;overflow:hidden">
            <div style="background:#652f8e;color:#fff;padding:16px 18px;display:flex;gap:10px;align-items:center">
              <div style="width:38px;height:38px;border-radius:50%;border:2px solid #fff;background:#f28c28 url(${DUMMY_IMG[porKey] ?? ''}) top center/cover"></div>
              <b>${escHtml(kep.pembicara ?? 'Mika')}</b>
            </div>
            <div style="padding:14px">
              ${chatBubbles}
              <div style="font-size:12px;color:#652f8e;font-weight:800;margin:14px 2px 8px">Balas ${escHtml(kep.pembicara ?? 'Mika')}:</div>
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
            `<button class="nf-opt ${lk ? 'lock' : ''}" data-pick="${i}" ${lk ? 'aria-disabled="true"' : ''}><span class="l">${escHtml(o.label ?? String.fromCharCode(65 + i))}</span>${escHtml(o.teks)}${lk ? `<span class="nf-why">${escHtml(lk)}</span>` : ''}</button>`,
        )
        .join('');

      stage = drawDummyScreen(
        `${renderBgImg(this.bgKey())}
        ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
        ${renderHudHtml(this.gameData)}
        <div class="nf-dim"></div>
        ${renderPorImg(porKey, 'left:70px;top:190px;width:250px;height:460px')}
        <div class="nf-panel" style="left:340px;top:200px;width:880px;padding:26px 30px">
          <div class="nf-kick">KEPUTUSAN</div>
          <div style="font-size:23px;font-weight:800;margin:6px 0 18px">${escHtml(kep.pertanyaan ?? '')}</div>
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
  }

  private renderAkibat(pil: PilihanKeputusan): void {
    const state = getGameState();
    let delta: Record<string, number> = {};
    if (state) {
      const before = { ...state.getSnapshot().indikator };
      state.terapkanEfek(pil.efek, pil.id);
      const after = state.getSnapshot().indikator;
      delta = computeActualDelta(before, after, pil.efek);
      persistCurrentState();
    }

    const porKey = `por_${(this.bab.keputusan.pembicara ?? 'mika').toLowerCase()}`;
    const flagHtml = pil.efek.flag?.belajar_bareng
      ? '<div style="margin-top:8px;font-size:14px;color:#fcd34d;font-weight:700">★ Janji belajar bareng tersimpan</div>'
      : '';

    const stage = drawDummyScreen(
      `${renderBgImg(this.bgKey())}
      ${renderChapHtml(this.bab.waktu ?? '', this.bab.lokasi ?? '')}
      ${renderHudHtml(this.gameData, delta)}
      <div class="nf-dim"></div>
      ${renderPorImg('por_naomi', 'left:70px;top:190px;width:230px;height:460px')}
      ${renderPorImg(porKey, 'right:70px;top:190px;width:230px;height:460px')}
      <div class="nf-panel" style="left:330px;top:240px;width:620px;padding:28px 30px">
        <div class="nf-kick">YANG TERJADI</div>
        <div style="font-size:21px;line-height:1.5;margin:8px 0 18px">${escHtml(pil.reaksi)}</div>
        <div>${renderChipsHtml(this.gameData, delta)}</div>
        ${flagHtml}
        <div style="text-align:right;margin-top:16px"><button class="nf-btn y" data-act="next">Lanjut</button></div>
      </div>`,
      pil.id,
    );

    stage.querySelector('[data-act="next"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      const next =
        pil.lanjutKe ?? this.bab.keputusan.lanjutKe ?? this.bab.lanjutKe ?? 'ending';
      goToTarget(this, next);
    });
  }
}
