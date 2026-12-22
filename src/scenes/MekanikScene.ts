import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { goToTarget, persistCurrentState } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import {
  computeActualDelta,
  drawDummyScreen,
  escHtml,
  formatClock,
  formatRupiah,
  renderChapHtml,
  renderChipsHtml,
  renderHudHtml,
} from '../systems/ui.ts';
import type { EfekPerubahan, GameData, MekanikData } from '../types/index.ts';

interface MekanikSceneInitData {
  targetId?: string;
  fromQa?: boolean;
  data?: MekanikData;
}

export class MekanikScene extends Phaser.Scene {
  private mek!: MekanikData;
  private gameData!: GameData;
  private timerHandle: number | null = null;
  private timeLeft = 60;
  private step = 0;
  private ans = new Map<string, string>();
  private selId: string | null = null;
  private startingSaldo = 300000;
  private scored = false;

  constructor() {
    super('MekanikScene');
  }

  init(initData?: MekanikSceneInitData): void {
    const m1 = this.cache.json.get('m1') as MekanikData;
    this.mek = initData?.data ?? m1;
    this.gameData = this.cache.json.get('game') as GameData;
    this.timeLeft = this.mek.durasi;
    this.step = 0;
    this.ans.clear();
    this.selId = null;
    this.scored = false;

    const state = getGameState();
    const flagKey = this.mek.saldo?.flagPengurang;
    const isReduced = Boolean(flagKey && state?.getSnapshot().flag[flagKey]);
    this.startingSaldo = isReduced
      ? (this.mek.saldo?.awalJikaFlag ?? 50000)
      : (this.mek.saldo?.awal ?? 300000);
  }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.clearTimer());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.clearTimer());

    const state = getGameState();
    state?.setPosisi({ tipe: 'mekanik', id: this.mek.id }, 'mekanik_start');
    persistCurrentState();

    if (this.mek.tipe === 'budget') {
      this.renderM2();
    } else {
      this.renderM1();
    }
    this.startTick();
  }

  private clearTimer(): void {
    if (this.timerHandle !== null) {
      window.clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  private startTick(): void {
    this.clearTimer();
    this.timerHandle = window.setInterval(() => {
      this.timeLeft = Math.max(0, this.timeLeft - 1);
      const t = document.getElementById('nf-tm');
      if (t) {
        t.textContent =
          this.mek.tipe === 'budget'
            ? `Waktu ${formatClock(this.timeLeft)}`
            : `00:${String(this.timeLeft).padStart(2, '0')}`;
      }
      if (this.timeLeft <= 0) {
        this.clearTimer();
        if (this.mek.tipe === 'budget') {
          this.renderM2Hasil();
        } else {
          this.renderM1Hasil();
        }
      }
    }, 1000);
  }

  private renderM1(): void {
    if (this.step >= this.mek.item.length) {
      this.renderM1Hasil();
      return;
    }
    const n = this.mek.item[this.step];
    const cats = this.mek.kategori ?? [];

    const stage = drawDummyScreen(
      `${renderChapHtml('MEKANIK 1', this.mek.judul)}
      ${renderHudHtml(this.gameData)}
      <div class="nf-panel" style="left:500px;top:110px;width:280px;padding:10px 14px;text-align:center;border-radius:999px">
        <b style="color:#fcd34d" id="nf-tm">00:${String(this.timeLeft).padStart(2, '0')}</b> · Notifikasi ${this.step + 1} dari ${this.mek.item.length}
      </div>
      <div class="nf-card" style="position:absolute;left:430px;top:178px;width:420px;padding:18px 20px;transform:rotate(-2deg)">
        <div style="display:flex;gap:12px;align-items:center">
          <span class="nf-ic" style="width:42px;height:42px;border-radius:12px;background:#ede5f7"></span>
          <div><b style="color:#652f8e">${escHtml(n.pengirim ?? '')}</b><div style="font-size:12px;color:#777">baru saja</div></div>
        </div>
        <div style="font-size:19px;font-weight:700;margin-top:10px">"${escHtml(n.pertanyaan)}"</div>
        <div style="font-size:12px;color:#9a8ab0;margin-top:8px">Pilih kotak tujuan di bawah</div>
      </div>
      ${cats
        .map(
          (c, i) =>
            `<button class="nf-drop" style="left:${140 + i * 350}px;top:440px;width:300px;height:190px;border-color:${c.warna ?? '#fcd34d'}" data-m1="${escHtml(c.id)}"><div style="font-size:24px;font-weight:900">${escHtml(c.label)}</div><div style="font-size:14px;opacity:.8;margin-top:4px">${escHtml(c.sublabel ?? '')}</div></button>`,
        )
        .join('')}`,
      this.mek.id,
    );

    stage.querySelectorAll<HTMLButtonElement>('[data-m1]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = btn.dataset.m1 ?? '';
        this.ans.set(n.id, picked);
        const ok = String(n.jawabanBenar) === picked;
        audioManager.playSfx(this, ok ? 'g2_sfx_benar' : 'g2_sfx_salah', ok ? 'good' : 'bad');
        this.step += 1;
        this.renderM1();
      });
    });
  }

  private renderM1Hasil(): void {
    this.clearTimer();
    const ok = this.mek.item.filter(
      (n) => this.ans.get(n.id) === String(n.jawabanBenar),
    ).length;

    let delta: Record<string, number> = {};
    if (!this.scored) {
      this.scored = true;
      const efek: EfekPerubahan = {
        indikator: { attention: ok >= 4 ? 1 : ok <= 1 ? -1 : 0 },
      };
      const state = getGameState();
      if (state) {
        const before = { ...state.getSnapshot().indikator };
        state.terapkanEfek(efek, this.mek.id);
        delta = computeActualDelta(before, state.getSnapshot().indikator, efek);
        persistCurrentState();
      }
    }

    const catMap = new Map((this.mek.kategori ?? []).map((c) => [c.id, c.label]));
    const rows = this.mek.item.map((n) => {
      const right = String(n.jawabanBenar);
      const mine = this.ans.get(n.id);
      return [
        `${n.pengirim ?? ''}: "${n.pertanyaan}"`,
        catMap.get(right) ?? right,
        mine === right,
        n.penjelasan ?? '',
        mine ? (catMap.get(mine) ?? mine) : 'Tidak dijawab',
      ] as [string, string, boolean, string, string];
    });

    this.renderHasil(
      'MEKANIK 1',
      this.mek.judul,
      `${ok} dari ${this.mek.item.length} benar`,
      delta,
      rows,
    );
  }

  private computeRemainingSaldo(): number {
    // Sesuai Dummy NAT-FOMO.html: Kebutuhan dan Tabungan memotong saldo berjalan
    const spent = this.mek.item.reduce((sum, it) => {
      const placed = this.ans.get(it.id);
      return sum + (placed && placed !== 'ingin' ? (it.harga ?? 0) : 0);
    }, 0);
    return this.startingSaldo - spent;
  }

  private renderM2(): void {
    const bal = this.computeRemainingSaldo();
    const cats = this.mek.kategori ?? [];
    const pool = this.mek.item
      .filter((it) => !this.ans.has(it.id))
      .map(
        (it) =>
          `<button class="nf-card" style="display:block;width:100%;text-align:left;margin-bottom:10px;outline:${this.selId === it.id ? '3px solid #fcd34d' : 'none'}" data-sel="${escHtml(it.id)}"><b>${escHtml(it.pertanyaan)}</b><div style="color:#652f8e;font-weight:800">${formatRupiah(it.harga ?? 0)}</div></button>`,
      )
      .join('');

    const colsHtml = cats
      .map((c, j) => {
        const itemsHtml = this.mek.item
          .filter((it) => this.ans.get(it.id) === c.id)
          .map(
            (it) =>
              `<div class="nf-card" style="padding:10px 12px;margin-bottom:8px;font-size:14px"><b>${escHtml(it.pertanyaan)}</b><div style="color:#652f8e;font-weight:800">${formatRupiah(it.harga ?? 0)}</div></div>`,
          )
          .join('');
        return `<button class="nf-drop" style="left:${360 + j * 300}px;top:200px;width:280px;height:420px;border-color:${c.warna ?? '#fcd34d'};justify-content:flex-start;padding:14px;align-items:stretch;text-align:left" data-m2="${escHtml(c.id)}"><div style="font-size:20px;font-weight:900;margin-bottom:10px">${escHtml(c.label)}</div>${itemsHtml}</button>`;
      })
      .join('');

    const stage = drawDummyScreen(
      `${renderChapHtml('MEKANIK 2', this.mek.judul)}
      ${renderHudHtml(this.gameData)}
      <div class="nf-panel" style="left:30px;top:110px;width:1220px;padding:14px 22px;display:flex;align-items:center;gap:18px;border-radius:18px">
        <div style="font-size:14px;font-weight:700">Saldo</div>
        <div style="flex:1;height:16px;border-radius:8px;background:rgba(255,255,255,.18);overflow:hidden">
          <div style="width:${(Math.max(0, bal) / this.startingSaldo) * 100}%;height:100%;background:${bal < 0 ? '#f87171' : '#fcd34d'}"></div>
        </div>
        <div style="font-size:20px;font-weight:900;color:${bal < 0 ? '#fca5a5' : '#fcd34d'}">${formatRupiah(bal)}</div>
        <div style="font-size:14px;opacity:.8">dari ${formatRupiah(this.startingSaldo)}</div>
        <div style="font-size:16px;font-weight:800" id="nf-tm">Waktu ${formatClock(this.timeLeft)}</div>
      </div>
      <div style="position:absolute;left:30px;top:200px;width:300px">
        <div class="nf-kick" style="margin-bottom:8px">BELUM DITEMPATKAN</div>
        ${pool || '<div style="opacity:.7;font-size:14px">Semua item sudah ditempatkan</div>'}
        <div style="font-size:12px;opacity:.7;margin-top:6px">Klik item, lalu klik kolom tujuan</div>
      </div>
      ${colsHtml}
      <button class="nf-btn y" style="position:absolute;right:30px;bottom:44px;height:52px" data-act="save">Simpan anggaran</button>`,
      this.mek.id,
    );

    stage.querySelectorAll<HTMLButtonElement>('[data-sel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selId = btn.dataset.sel ?? null;
        this.renderM2();
      });
    });

    stage.querySelectorAll<HTMLButtonElement>('[data-m2]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.selId) return;
        const catId = btn.dataset.m2 ?? '';
        this.ans.set(this.selId, catId);
        this.selId = null;
        audioManager.playSfx(this, 'g2_sfx_koin', 'click');
        this.renderM2();
      });
    });

    stage.querySelector('[data-act="save"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_simpan', 'save');
      this.renderM2Hasil();
    });
  }

  private renderM2Hasil(): void {
    this.clearTimer();
    const ok = this.mek.item.filter(
      (it) => this.ans.get(it.id) === String(it.jawabanBenar),
    ).length;
    const bal = this.computeRemainingSaldo();

    let delta: Record<string, number> = {};
    if (!this.scored) {
      this.scored = true;
      const efek: EfekPerubahan = {
        indikator: { finance: ok >= 4 && bal >= 0 ? 1 : ok <= 1 || bal < 0 ? -1 : 0 },
      };
      const state = getGameState();
      if (state) {
        const before = { ...state.getSnapshot().indikator };
        state.terapkanEfek(efek, this.mek.id);
        delta = computeActualDelta(before, state.getSnapshot().indikator, efek);
        persistCurrentState();
      }
    }

    const catMap = new Map((this.mek.kategori ?? []).map((c) => [c.id, c.label]));
    const rows = this.mek.item.map((it) => {
      const right = String(it.jawabanBenar);
      const mine = this.ans.get(it.id);
      return [
        `${it.pertanyaan}, ${formatRupiah(it.harga ?? 0)}`,
        catMap.get(right) ?? right,
        mine === right,
        it.penjelasan ?? '',
        mine ? (catMap.get(mine) ?? mine) : 'Tidak ditempatkan',
      ] as [string, string, boolean, string, string];
    });

    this.renderHasil(
      'MEKANIK 2',
      this.mek.judul,
      `${ok} dari ${this.mek.item.length} benar · sisa saldo ${formatRupiah(bal)}`,
      delta,
      rows,
    );
  }

  private renderHasil(
    kick: string,
    title: string,
    scoreText: string,
    delta: Record<string, number>,
    rows: Array<[string, string, boolean, string, string]>,
  ): void {
    const rowsHtml = rows
      .map(
        ([it, ans, ok, why, mine]) =>
          `<div class="nf-row"><div style="flex:1"><div style="font-size:15px">${escHtml(it)}</div><div style="font-size:12px;opacity:.7;margin-top:2px">${escHtml(why)}</div></div><div style="width:200px;font-size:13px"><b style="color:#fcd34d">${escHtml(ans)}</b>${ok ? '' : `<div style="opacity:.7">Jawabanmu: ${escHtml(mine)}</div>`}</div><span class="nf-tag ${ok ? 'nf-up2' : 'nf-dn2'}">${ok ? 'Benar' : 'Salah'}</span></div>`,
      )
      .join('');

    const stage = drawDummyScreen(
      `${renderChapHtml(kick, title)}
      ${renderHudHtml(this.gameData, delta)}
      <div class="nf-panel" style="left:150px;top:100px;width:980px;padding:24px 32px">
        <div style="display:flex;align-items:baseline;gap:14px;flex-wrap:wrap">
          <div style="font-size:28px;font-weight:900">${escHtml(scoreText)}</div>
          ${renderChipsHtml(this.gameData, delta)}
        </div>
        <div style="font-size:13px;opacity:.75;margin:4px 0 6px">Jawaban benar dan alasannya</div>
        ${rowsHtml}
        <div style="text-align:right;margin-top:14px"><button class="nf-btn y" data-act="next">Lanjut</button></div>
      </div>`,
      `${this.mek.id}_hasil`,
    );

    stage.querySelector('[data-act="next"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      goToTarget(this, this.mek.lanjutKe ?? 'ending');
    });
  }
}
