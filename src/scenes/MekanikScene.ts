import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { BUDGET_ICON_MAP, FIGMA_ASSETS } from '../systems/figmaAssets.ts';
import { goToTarget, persistCurrentState } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import {
  computeActualDelta,
  drawScreen,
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

const TRAY_IMG_BY_ID: Record<string, string> = {
  buka: FIGMA_ASSETS.m1_tray_buka,
  nanti: FIGMA_ASSETS.m1_tray_nanti,
  abaikan: FIGMA_ASSETS.m1_tray_abaikan,
};

const COL_STYLE_BY_ID: Record<string, { bg: string; edge: string; base: string; titleColor: string }> = {
  butuh: { bg: 'linear-gradient(180deg,#4deebb 0%,#12c596 100%)', edge: '#0b8b82', base: '#07636e', titleColor: '#063b3e' },
  ingin: { bg: 'linear-gradient(180deg,#ff6b81 0%,#e11d48 100%)', edge: '#be123c', base: '#881337', titleColor: '#ffffff' },
  tabung: { bg: 'linear-gradient(180deg,#7b6ef6 0%,#4e3ec7 100%)', edge: '#2b1e8c', base: '#1b1263', titleColor: '#ffffff' },
};

export class MekanikScene extends Phaser.Scene {
  private mek!: MekanikData;
  private gameData!: GameData;
  private timerHandle: number | null = null;
  private timeLeft = 60;
  private step = 0;
  private ans = new Map<string, string>();
  private selId: string | null = null;
  private startingSaldo = 300000;
  private isSaldoReduced = false;
  private wrongStreak = 0;
  private scored = false;
  private activeDragCleanup: (() => void) | null = null;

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
    this.wrongStreak = 0;
    this.scored = false;

    const state = getGameState();
    const flagKey = this.mek.saldo?.flagPengurang;
    this.isSaldoReduced = Boolean(flagKey && state?.getSnapshot().flag[flagKey]);
    this.startingSaldo = this.isSaldoReduced
      ? (this.mek.saldo?.awalJikaFlag ?? 50000)
      : (this.mek.saldo?.awal ?? 300000);
  }

  create(): void {
    const cleanup = () => {
      this.clearTimer();
      this.activeDragCleanup?.();
      this.activeDragCleanup = null;
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);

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
            ? formatClock(this.timeLeft)
            : `${formatClock(this.timeLeft)} · Notifikasi ${Math.min(this.step + 1, this.mek.item.length)} dari ${this.mek.item.length}`;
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

  private bindPointerDrag(
    sourceEl: HTMLElement,
    targetSelector: string,
    onDrop: (targetEl: HTMLElement) => void,
    onDropOutside?: () => void,
    onTap?: () => void,
  ): void {
    sourceEl.addEventListener('pointerdown', (downEv: PointerEvent) => {
      if (downEv.button !== 0 && downEv.pointerType === 'mouse') return;
      this.activeDragCleanup?.();

      const startX = downEv.clientX;
      const startY = downEv.clientY;
      let dragging = false;
      let ghost: HTMLElement | null = null;
      let hoveredTarget: HTMLElement | null = null;

      const clearHover = () => {
        if (hoveredTarget) {
          hoveredTarget.classList.remove('is-drop-hover');
          hoveredTarget = null;
        }
      };

      const findTarget = (x: number, y: number): HTMLElement | null => {
        const els = document.elementsFromPoint(x, y);
        for (const el of els) {
          const hit = (el as HTMLElement).closest?.(targetSelector) as HTMLElement | null;
          if (hit) return hit;
        }
        return null;
      };

      const onMove = (moveEv: PointerEvent) => {
        if (moveEv.pointerId !== downEv.pointerId) return;
        const dist = Math.hypot(moveEv.clientX - startX, moveEv.clientY - startY);
        if (!dragging && dist >= 6) {
          dragging = true;
          const rect = sourceEl.getBoundingClientRect();
          ghost = sourceEl.cloneNode(true) as HTMLElement;
          ghost.classList.add('nf-drag-ghost');
          ghost.style.width = `${rect.width}px`;
          ghost.style.height = `${rect.height}px`;
          ghost.style.left = `${moveEv.clientX}px`;
          ghost.style.top = `${moveEv.clientY}px`;
          ghost.style.position = 'fixed';
          ghost.style.margin = '0';
          document.body.appendChild(ghost);
          sourceEl.style.opacity = '0.35';
        }
        if (dragging && ghost) {
          moveEv.preventDefault();
          ghost.style.left = `${moveEv.clientX}px`;
          ghost.style.top = `${moveEv.clientY}px`;
          const hit = findTarget(moveEv.clientX, moveEv.clientY);
          if (hit !== hoveredTarget) {
            clearHover();
            if (hit) {
              hit.classList.add('is-drop-hover');
              hoveredTarget = hit;
            }
          }
        }
      };

      const finish = (upEv: PointerEvent, cancelled: boolean) => {
        if (upEv.pointerId !== downEv.pointerId) return;
        cleanup();
        if (dragging) {
          const hit = cancelled ? null : findTarget(upEv.clientX, upEv.clientY);
          if (hit) {
            onDrop(hit);
          } else if (!cancelled) {
            onDropOutside?.();
          }
        } else if (!cancelled) {
          onTap?.();
        }
      };

      const onUp = (ev: PointerEvent) => finish(ev, false);
      const onCancel = (ev: PointerEvent) => finish(ev, true);

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        clearHover();
        ghost?.remove();
        ghost = null;
        sourceEl.style.opacity = '';
        if (this.activeDragCleanup === cleanup) {
          this.activeDragCleanup = null;
        }
      };

      this.activeDragCleanup = cleanup;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    });
  }

  private pickM1Category(itemId: string, expectedAnswer: string, picked: string): void {
    this.ans.set(itemId, picked);
    const ok = expectedAnswer === picked;
    if (ok) {
      this.wrongStreak = 0;
    } else {
      this.wrongStreak += 1;
    }
    audioManager.playSfx(this, ok ? 'g2_sfx_benar' : 'g2_sfx_salah', ok ? 'good' : 'bad');
    this.step += 1;
    this.renderM1();
  }

  private renderM1(): void {
    this.activeDragCleanup?.();
    if (this.step >= this.mek.item.length) {
      this.renderM1Hasil();
      return;
    }
    const n = this.mek.item[this.step];
    const cats = this.mek.kategori ?? [];
    const hintText =
      this.wrongStreak >= 2 && this.mek.hint.length > 0
        ? this.mek.hint[Math.min(this.wrongStreak - 2, this.mek.hint.length - 1)]
        : '';

    const stage = drawScreen(
      `${renderChapHtml('MEKANIK 1', this.mek.judul)}
      ${renderHudHtml(this.gameData)}
      <div class="nf-panel-dark" style="left:470px;top:116px;width:340px;height:52px;border-radius:14px;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 16px">
        <img src="${FIGMA_ASSETS.m1_timer}" alt="" style="width:28px;height:28px;object-fit:contain" />
        <span id="nf-tm" style="font-size:16px;font-weight:700">${formatClock(this.timeLeft)} · Notifikasi ${this.step + 1} dari ${this.mek.item.length}</span>
      </div>
      <div id="nf-m1-card" class="nf-card-light nf-draggable" style="position:absolute;left:430px;top:202px;width:420px;min-height:132px;padding:18px 20px;display:flex;gap:16px;align-items:center">
        <div style="width:74px;height:74px;border-radius:14px;background:#e4ecff;border:2.5px solid #6a78f0;display:flex;align-items:center;justify-content:center;flex:none">
          <img src="${FIGMA_ASSETS.m1_sender_group}" alt="" style="width:52px;height:52px;object-fit:contain" />
        </div>
        <div>
          <div style="font-size:14px;font-weight:700;color:#3a62e0">${escHtml(n.pengirim ?? '')}</div>
          <div style="font-size:20px;font-weight:700;line-height:1.3;margin-top:4px;color:#1e1469">${escHtml(n.pertanyaan)}</div>
        </div>
      </div>
      <img src="${FIGMA_ASSETS.m1_hand}" alt="" style="position:absolute;left:878px;top:234px;width:72px;height:72px;object-fit:contain;pointer-events:none" />
      ${hintText ? `<div class="nf-m1-hint">Hint: ${escHtml(hintText)}</div>` : ''}
      ${cats
        .map(
          (c, i) =>
            `<button class="nf-tray-btn" style="left:${153 + i * 350}px;top:392px" data-m1="${escHtml(c.id)}">
              <img src="${TRAY_IMG_BY_ID[c.id] ?? ''}" alt="${escHtml(c.label)}" />
              <div style="font-family:var(--nf-font-display);font-size:24px;font-weight:700;margin-top:10px;color:#fff">${escHtml(c.label)}</div>
              <div style="font-size:14px;color:#e0e7ff;margin-top:2px">${escHtml(c.sublabel ?? '')}</div>
            </button>`,
        )
        .join('')}`,
      this.mek.id,
    );

    const cardEl = stage.querySelector<HTMLElement>('#nf-m1-card');
    if (cardEl) {
      this.bindPointerDrag(cardEl, '[data-m1]', (target) => {
        const picked = target.dataset.m1 ?? '';
        if (picked) this.pickM1Category(n.id, String(n.jawabanBenar), picked);
      });
    }

    stage.querySelectorAll<HTMLButtonElement>('[data-m1]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = btn.dataset.m1 ?? '';
        this.pickM1Category(n.id, String(n.jawabanBenar), picked);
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
      '',
      delta,
      rows,
    );
  }

  private computeRemainingSaldo(): number {
    const spent = this.mek.item.reduce((sum, it) => {
      const placed = this.ans.get(it.id);
      return sum + (placed && placed !== 'ingin' ? (it.harga ?? 0) : 0);
    }, 0);
    return this.startingSaldo - spent;
  }

  private renderM2(): void {
    this.activeDragCleanup?.();
    const bal = this.computeRemainingSaldo();
    const pct = Math.max(0, Math.min(100, (bal / this.startingSaldo) * 100));
    const cats = this.mek.kategori ?? [];
    const saldoNote =
      this.isSaldoReduced && this.mek.saldo?.alasanPengurang
        ? `<div class="nf-m2-saldo-note">${escHtml(this.mek.saldo.alasanPengurang)}</div>`
        : '';

    const makeCard = (it: MekanikData['item'][number], inCol = false): string => {
      const iconUrl = BUDGET_ICON_MAP[it.id] ?? '';
      const selCls = this.selId === it.id ? ' is-selected' : '';
      return `<button class="nf-card-light nf-draggable${selCls}" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:9px 12px 10px" data-${inCol ? 'unplace' : 'sel'}="${escHtml(it.id)}">
        <span class="nf-budget-icon-box"><img src="${iconUrl}" alt="" /></span>
        <span style="display:block">
          <span style="display:block;font-size:14.5px;font-weight:700;color:#1e1469;line-height:1.25">${escHtml(it.pertanyaan)}</span>
          <span style="display:block;font-size:14px;font-weight:700;color:#2b5ae0;margin-top:2px">${formatRupiah(it.harga ?? 0)}</span>
        </span>
      </button>`;
    };

    const pool = this.mek.item
      .filter((it) => !this.ans.has(it.id))
      .map((it) => makeCard(it, false))
      .join('');

    const colsHtml = cats
      .map((c, j) => {
        const st = COL_STYLE_BY_ID[c.id] ?? COL_STYLE_BY_ID.tabung;
        const itemsHtml = this.mek.item
          .filter((it) => this.ans.get(it.id) === c.id)
          .map((it) => makeCard(it, true))
          .join('');
        return `<div role="button" tabindex="0" class="nf-budget-col" style="left:${362 + j * 300}px;cursor:pointer;background:${st.bg};border:3px solid ${st.edge};box-shadow:inset 0 2px 0 rgba(255,255,255,.45),0 6px 0 ${st.base}" data-m2="${escHtml(c.id)}">
          <span class="nf-col-gloss"></span>
          <span style="display:block;font-family:var(--nf-font-display);font-size:21px;font-weight:700;text-align:center;color:${st.titleColor};padding-top:2px">${escHtml(c.label)}</span>
          <span class="nf-budget-col-inner">${itemsHtml}</span>
        </div>`;
      })
      .join('');

    const stage = drawScreen(
      `${renderChapHtml('MEKANIK 2', this.mek.judul)}
      ${renderHudHtml(this.gameData)}
      <div class="nf-panel-dark" style="left:24px;top:114px;width:1232px;height:64px;padding:0 22px;display:flex;align-items:center;gap:16px">
        <img src="${FIGMA_ASSETS.m2_wallet}" alt="" style="width:40px;height:40px;object-fit:contain" />
        <span style="font-family:var(--nf-font-display);font-size:19px;font-weight:600">Saldo</span>
        <div style="flex:1;height:20px;border-radius:999px;background:#1a1160;border:2.5px solid #8172ff;overflow:hidden">
          <div style="width:${pct}%;height:100%;border-radius:999px;background:${bal < 0 ? 'linear-gradient(180deg,#ff8fa3,#f43f5e)' : 'linear-gradient(180deg,#4deebb,#12c596)'};transition:width .25s ease"></div>
        </div>
        <span style="font-family:var(--nf-font-display);font-size:23px;font-weight:700;color:${bal < 0 ? '#ff8fa3' : '#ffd23e'}">${formatRupiah(bal)}</span>
        <span style="font-size:13px;color:#dbe4ff">dari ${formatRupiah(this.startingSaldo)}</span>
        <img src="${FIGMA_ASSETS.m2_timer}" alt="" style="width:32px;height:32px;object-fit:contain;margin-left:8px" />
        <span id="nf-tm" style="font-family:var(--nf-font-display);font-size:20px;font-weight:600;width:58px">${formatClock(this.timeLeft)}</span>
      </div>
      ${saldoNote}

      <div style="position:absolute;left:28px;top:204px;width:308px;display:flex;flex-direction:column;gap:8px">
        <div style="font-size:13px;font-weight:700;letter-spacing:1px;color:#ffd23e;margin-bottom:2px">BELUM DITEMPATKAN</div>
        ${pool || '<div style="opacity:.8;font-size:14px">Semua item sudah ditempatkan</div>'}
        <div style="text-align:center;margin-top:6px"><img src="${FIGMA_ASSETS.m1_hand}" alt="" style="width:52px;height:52px;object-fit:contain" /></div>
      </div>

      ${colsHtml}

      <button class="nf-btn-teal" style="position:absolute;right:38px;bottom:24px;width:236px;height:56px" data-act="save">Simpan anggaran</button>`,
      this.mek.id,
    );

    stage.querySelectorAll<HTMLButtonElement>('[data-sel]').forEach((btn) => {
      const id = btn.dataset.sel ?? '';
      this.bindPointerDrag(
        btn,
        '[data-m2]',
        (target) => {
          const colId = target.dataset.m2 ?? '';
          if (id && colId) {
            this.ans.set(id, colId);
            this.selId = null;
            audioManager.playSfx(this, 'g2_sfx_koin', 'click');
            this.renderM2();
          }
        },
        undefined,
        () => {
          this.selId = id || null;
          this.renderM2();
        },
      );
    });

    stage.querySelectorAll<HTMLButtonElement>('[data-unplace]').forEach((btn) => {
      const id = btn.dataset.unplace ?? '';
      this.bindPointerDrag(
        btn,
        '[data-m2]',
        (target) => {
          const colId = target.dataset.m2 ?? '';
          if (id && colId) {
            this.ans.set(id, colId);
            this.selId = null;
            audioManager.playSfx(this, 'g2_sfx_koin', 'click');
            this.renderM2();
          }
        },
        () => {
          if (id) {
            this.ans.delete(id);
            this.renderM2();
          }
        },
        () => {
          if (id) {
            this.ans.delete(id);
            this.renderM2();
          }
        },
      );
    });

    stage.querySelectorAll<HTMLElement>('[data-m2]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.selId) return;
        this.ans.set(this.selId, btn.dataset.m2 ?? '');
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
      `${ok} dari ${this.mek.item.length} benar`,
      `Sisa saldo ${formatRupiah(bal)}`,
      delta,
      rows,
    );
  }

  private renderHasil(
    kick: string,
    title: string,
    scoreText: string,
    subScore: string,
    delta: Record<string, number>,
    rows: Array<[string, string, boolean, string, string]>,
  ): void {
    const rowsHtml = rows
      .map(
        ([it, ans, ok, why, mine]) =>
          `<div class="nf-result-row">
            <div style="flex:1">
              <div style="font-size:15px;font-weight:700;color:#1e1469">${escHtml(it)}</div>
              <div style="font-size:12.5px;color:#475569;margin-top:2px">${escHtml(why)}</div>
            </div>
            <div style="width:180px;font-size:14px;text-align:right">
              <b style="color:#2b3cb8">${escHtml(ans)}</b>
              ${ok ? '' : `<div style="font-size:12px;color:#be123c;font-weight:600">Kamu: ${escHtml(mine)}</div>`}
            </div>
            <img src="${ok ? FIGMA_ASSETS.icon_check : FIGMA_ASSETS.icon_wrong}" alt="" style="width:38px;height:38px;object-fit:contain;flex:none" />
            <div style="width:58px;font-size:14px;font-weight:700;color:${ok ? '#0b8b82' : '#be123c'}">${ok ? 'Benar' : 'Salah'}</div>
          </div>`,
      )
      .join('');

    const stage = drawScreen(
      `${renderChapHtml(kick, title)}
      ${renderHudHtml(this.gameData, delta)}
      <div class="nf-panel-light-gold" style="left:150px;top:114px;width:980px;height:560px;padding:24px 36px 20px;display:flex;flex-direction:column">
        <div style="position:absolute;left:50%;top:-24px;transform:translateX(-50%);width:240px;height:50px;background:linear-gradient(180deg,#ffc93d 0%,#f59e0b 100%);border:3px solid #9a3412;border-radius:10px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 0 #7c2d12">
          <img src="${FIGMA_ASSETS.ribbon_star}" alt="" style="width:34px;height:34px;object-fit:contain" />
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;padding-bottom:10px;border-bottom:2px solid #cbd5f5">
          <div>
            <div style="font-family:var(--nf-font-display);font-size:28px;font-weight:700;color:#1e1469">${escHtml(scoreText)}</div>
            ${subScore ? `<div style="font-size:14px;font-weight:700;color:#3a62e0">${escHtml(subScore)}</div>` : ''}
          </div>
          <div>${renderChipsHtml(this.gameData, delta)}</div>
        </div>
        <div style="flex:1;overflow-y:auto;padding-right:4px">${rowsHtml}</div>
        <div style="text-align:right;padding-top:12px"><button class="nf-btn-teal" style="width:154px;height:50px" data-act="next">Lanjut</button></div>
      </div>`,
      `${this.mek.id}_hasil`,
    );

    stage.querySelector('[data-act="next"]')?.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      goToTarget(this, this.mek.lanjutKe ?? 'ending');
    });
  }
}
