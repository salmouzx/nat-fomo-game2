import Phaser from 'phaser';
import { audioManager } from '../systems/audio.ts';
import { goToTarget, persistCurrentState } from '../systems/flow.ts';
import { getGameState } from '../systems/state.ts';
import {
  clearUiStage,
  computeActualDelta,
  createChapterBadge,
  createEffectChips,
  createHudBar,
  createQaIdBadge,
  formatRupiah,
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

  // State Mekanik 1 (Triage)
  private triageIndex = 0;
  private triageAnswers = new Map<string, string>();
  private wrongStreak = 0;

  // State Mekanik 2 (Budget)
  private budgetPlacements = new Map<string, string>();
  private selectedBudgetItemId: string | null = null;
  private startingSaldo = 300000;
  private saldoReducedNote = '';

  constructor() {
    super('MekanikScene');
  }

  init(initData?: MekanikSceneInitData): void {
    const m1 = this.cache.json.get('m1') as MekanikData;
    this.mek = initData?.data ?? m1;
    this.gameData = this.cache.json.get('game') as GameData;
    this.timeLeft = this.mek.durasi;
    this.triageIndex = 0;
    this.triageAnswers.clear();
    this.wrongStreak = 0;
    this.budgetPlacements.clear();
    this.selectedBudgetItemId = null;

    const state = getGameState();
    const flagKey = this.mek.saldo?.flagPengurang;
    const isReduced = Boolean(flagKey && state?.getSnapshot().flag[flagKey]);
    this.startingSaldo = isReduced
      ? (this.mek.saldo?.awalJikaFlag ?? 50000)
      : (this.mek.saldo?.awal ?? 300000);
    this.saldoReducedNote = isReduced ? (this.mek.saldo?.alasanPengurang ?? '') : '';
  }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.clearTimer());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.clearTimer());

    const state = getGameState();
    state?.setPosisi({ tipe: 'mekanik', id: this.mek.id }, 'mekanik_start');
    persistCurrentState();

    this.startTimer();
    if (this.mek.tipe === 'budget') {
      this.renderBudget();
    } else {
      this.renderTriage();
    }
  }

  private clearTimer(): void {
    if (this.timerHandle !== null) {
      window.clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  private startTimer(): void {
    this.clearTimer();
    this.timerHandle = window.setInterval(() => {
      this.timeLeft = Math.max(0, this.timeLeft - 1);
      const pill = document.getElementById('nf-timer-pill');
      if (pill) {
        const mm = String(Math.floor(this.timeLeft / 60)).padStart(2, '0');
        const ss = String(this.timeLeft % 60).padStart(2, '0');
        pill.textContent = `Waktu ${mm}:${ss}`;
        pill.classList.toggle('low', this.timeLeft <= 15);
      }
      if (this.timeLeft <= 0) {
        this.clearTimer();
        if (this.mek.tipe === 'budget') {
          this.finishBudget();
        } else {
          this.finishTriage();
        }
      }
    }, 1000);
  }

  private formatClock(): string {
    const mm = String(Math.floor(this.timeLeft / 60)).padStart(2, '0');
    const ss = String(this.timeLeft % 60).padStart(2, '0');
    return `Waktu ${mm}:${ss}`;
  }

  private renderTriage(): void {
    const stage = clearUiStage();
    const bg = document.createElement('div');
    bg.className = 'nf-full-bg';

    bg.appendChild(createChapterBadge('MEKANIK 1', this.mek.judul));
    bg.appendChild(createHudBar(this.gameData));

    const shell = document.createElement('div');
    shell.className = 'nf-minigame-shell';

    const header = document.createElement('div');
    header.className = 'nf-mg-header';
    const info = document.createElement('div');
    const hTitle = document.createElement('div');
    hTitle.style.fontWeight = '800';
    hTitle.style.fontSize = '18px';
    hTitle.textContent = `Notifikasi ${Math.min(this.triageIndex + 1, this.mek.item.length)} dari ${this.mek.item.length}`;
    const hSub = document.createElement('div');
    hSub.style.fontSize = '13px';
    hSub.style.opacity = '0.8';
    hSub.textContent = 'Seret kartu notifikasi atau langsung klik kotak tujuan di bawah.';
    info.append(hTitle, hSub);

    const timer = document.createElement('div');
    timer.id = 'nf-timer-pill';
    timer.className = `nf-timer-pill${this.timeLeft <= 15 ? ' low' : ''}`;
    timer.textContent = this.formatClock();
    header.append(info, timer);
    shell.appendChild(header);

    if (this.wrongStreak >= 2 && this.mek.hint.length > 0) {
      const hint = document.createElement('div');
      hint.className = 'nf-hint-banner';
      hint.style.marginTop = '12px';
      hint.textContent = `Hint: ${this.mek.hint[0]} ${this.mek.hint[1] ?? ''}`;
      shell.appendChild(hint);
    }

    const currentItem = this.mek.item[this.triageIndex];
    if (currentItem) {
      const card = document.createElement('div');
      card.className = 'nf-notif-card nf-interactive';
      card.draggable = true;
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer?.setData('text/plain', currentItem.id);
      });
      const sender = document.createElement('div');
      sender.className = 'nf-notif-sender';
      sender.textContent = currentItem.pengirim ?? 'Notifikasi';
      const txt = document.createElement('div');
      txt.className = 'nf-notif-text';
      txt.textContent = `"${currentItem.pertanyaan}"`;
      card.append(sender, txt);
      shell.appendChild(card);
    }

    const bins = document.createElement('div');
    bins.className = 'nf-bins';
    const categories = this.mek.kategori ?? [];
    for (const cat of categories) {
      const bin = document.createElement('button');
      bin.className = 'nf-bin';
      bin.style.borderColor = cat.warna ?? '#fcd34d';
      const t = document.createElement('div');
      t.className = 'nf-bin-title';
      t.style.color = cat.warna ?? '#fff';
      t.textContent = cat.label;
      const s = document.createElement('div');
      s.className = 'nf-bin-sub';
      s.textContent = cat.sublabel ?? '';
      bin.append(t, s);

      const handlePick = () => {
        if (!currentItem) return;
        this.triageAnswers.set(currentItem.id, cat.id);
        const correct = String(currentItem.jawabanBenar) === cat.id;
        if (correct) {
          this.wrongStreak = 0;
          audioManager.playSfx(this, 'g2_sfx_benar', 'good');
        } else {
          this.wrongStreak += 1;
          audioManager.playSfx(this, 'g2_sfx_salah', 'bad');
        }
        this.triageIndex += 1;
        if (this.triageIndex >= this.mek.item.length) {
          this.finishTriage();
        } else {
          this.renderTriage();
        }
      };

      bin.addEventListener('click', handlePick);
      bin.addEventListener('dragover', (e) => {
        e.preventDefault();
        bin.classList.add('is-over');
      });
      bin.addEventListener('dragleave', () => bin.classList.remove('is-over'));
      bin.addEventListener('drop', (e) => {
        e.preventDefault();
        bin.classList.remove('is-over');
        handlePick();
      });

      bins.appendChild(bin);
    }
    shell.appendChild(bins);

    bg.appendChild(shell);
    stage.appendChild(bg);
    const badge = createQaIdBadge(this.mek.id);
    if (badge) stage.appendChild(badge);
  }

  private finishTriage(): void {
    this.clearTimer();
    const correctCount = this.mek.item.filter(
      (item) => this.triageAnswers.get(item.id) === String(item.jawabanBenar),
    ).length;

    const rule = this.mek.efekHasil?.find(
      (r) => correctCount >= r.minBenar && correctCount <= r.maxBenar,
    );
    this.applyResultAndRender(
      correctCount,
      `${correctCount} dari ${this.mek.item.length} benar`,
      rule?.pesan ?? '',
      rule?.efek ?? {},
      this.triageAnswers,
    );
  }

  private computeRemainingSaldo(): number {
    let spent = 0;
    for (const item of this.mek.item) {
      const cat = this.budgetPlacements.get(item.id);
      if (cat === 'butuh' || cat === 'ingin' || cat === 'tabung') {
        spent += item.harga ?? 0;
      }
    }
    return this.startingSaldo - spent;
  }

  private renderBudget(): void {
    const stage = clearUiStage();
    const bg = document.createElement('div');
    bg.className = 'nf-full-bg';

    bg.appendChild(createChapterBadge('MEKANIK 2', this.mek.judul));
    bg.appendChild(createHudBar(this.gameData));

    const shell = document.createElement('div');
    shell.className = 'nf-minigame-shell';

    const header = document.createElement('div');
    header.className = 'nf-mg-header';
    const info = document.createElement('div');
    const hTitle = document.createElement('div');
    hTitle.style.fontWeight = '800';
    hTitle.style.fontSize = '18px';
    hTitle.textContent = this.mek.judul;
    const hSub = document.createElement('div');
    hSub.style.fontSize = '13px';
    hSub.style.opacity = '0.82';
    hSub.textContent =
      'Seret item ke kolom tujuan, atau ketuk item lalu ketuk kolom (klik item di kolom untuk mengembalikan).';
    info.append(hTitle, hSub);

    const timer = document.createElement('div');
    timer.id = 'nf-timer-pill';
    timer.className = `nf-timer-pill${this.timeLeft <= 15 ? ' low' : ''}`;
    timer.textContent = this.formatClock();
    header.append(info, timer);
    shell.appendChild(header);

    const remaining = this.computeRemainingSaldo();
    const saldoBar = document.createElement('div');
    saldoBar.className = 'nf-saldo-bar';
    const left = document.createElement('div');
    const sLbl = document.createElement('div');
    sLbl.style.fontSize = '12px';
    sLbl.style.opacity = '0.78';
    sLbl.textContent = `Saldo awal ${formatRupiah(this.startingSaldo)}${this.saldoReducedNote ? ` · ${this.saldoReducedNote}` : ''}`;
    const sVal = document.createElement('div');
    sVal.className = `nf-saldo-val${remaining < 0 ? ' minus' : ''}`;
    sVal.textContent = `Sisa: ${formatRupiah(remaining)}`;
    left.append(sLbl, sVal);

    const saveBtn = document.createElement('button');
    saveBtn.className = 'nf-btn nf-btn-primary';
    saveBtn.textContent = 'Simpan anggaran';
    saveBtn.disabled = this.budgetPlacements.size === 0;
    saveBtn.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_simpan', 'save');
      this.finishBudget();
    });
    saldoBar.append(left, saveBtn);
    shell.appendChild(saldoBar);

    const grid = document.createElement('div');
    grid.className = 'nf-budget-grid';

    // Kolom item belum ditempatkan
    const poolCol = document.createElement('div');
    poolCol.className = 'nf-budget-col nf-interactive';
    const poolHead = document.createElement('h4');
    poolHead.textContent = 'Daftar Item';
    poolCol.appendChild(poolHead);
    poolCol.addEventListener('dragover', (e) => {
      e.preventDefault();
      poolCol.classList.add('is-over');
    });
    poolCol.addEventListener('dragleave', () => poolCol.classList.remove('is-over'));
    poolCol.addEventListener('drop', (e) => {
      e.preventDefault();
      poolCol.classList.remove('is-over');
      const itemId = e.dataTransfer?.getData('text/plain');
      if (itemId) {
        this.budgetPlacements.delete(itemId);
        this.selectedBudgetItemId = null;
        this.renderBudget();
      }
    });

    for (const item of this.mek.item) {
      if (this.budgetPlacements.has(item.id)) continue;
      poolCol.appendChild(this.makeBudgetCard(item));
    }
    grid.appendChild(poolCol);

    // 3 kolom kategori
    for (const cat of this.mek.kategori ?? []) {
      const col = document.createElement('div');
      col.className = 'nf-budget-col nf-interactive';
      col.style.borderColor = cat.warna ?? 'rgba(255,255,255,0.28)';
      const head = document.createElement('h4');
      head.style.color = cat.warna ?? '#fff';
      head.textContent = cat.label;
      col.appendChild(head);

      const placeItem = (itemId: string) => {
        this.budgetPlacements.set(itemId, cat.id);
        this.selectedBudgetItemId = null;
        audioManager.playSfx(this, 'g2_sfx_koin', 'click');
        this.renderBudget();
      };

      col.addEventListener('click', (e) => {
        if (e.target === col || e.target === head) {
          if (this.selectedBudgetItemId) {
            placeItem(this.selectedBudgetItemId);
          }
        }
      });
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('is-over');
      });
      col.addEventListener('dragleave', () => col.classList.remove('is-over'));
      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('is-over');
        const itemId = e.dataTransfer?.getData('text/plain');
        if (itemId) placeItem(itemId);
      });

      for (const item of this.mek.item) {
        if (this.budgetPlacements.get(item.id) !== cat.id) continue;
        const placedCard = this.makeBudgetCard(item, true);
        col.appendChild(placedCard);
      }

      grid.appendChild(col);
    }

    shell.appendChild(grid);
    bg.appendChild(shell);
    stage.appendChild(bg);
    const badge = createQaIdBadge(this.mek.id);
    if (badge) stage.appendChild(badge);
  }

  private makeBudgetCard(
    item: MekanikData['item'][number],
    placed = false,
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = `nf-budget-item${this.selectedBudgetItemId === item.id ? ' selected' : ''}`;
    btn.draggable = true;
    btn.addEventListener('dragstart', (e) => {
      e.dataTransfer?.setData('text/plain', item.id);
    });
    btn.addEventListener('click', () => {
      if (placed) {
        this.budgetPlacements.delete(item.id);
        this.selectedBudgetItemId = null;
        this.renderBudget();
      } else {
        this.selectedBudgetItemId =
          this.selectedBudgetItemId === item.id ? null : item.id;
        this.renderBudget();
      }
    });
    const nm = document.createElement('div');
    nm.className = 'nf-budget-item-name';
    nm.textContent = item.pertanyaan;
    const pr = document.createElement('div');
    pr.className = 'nf-budget-item-price';
    pr.textContent = formatRupiah(item.harga ?? 0);
    btn.append(nm, pr);
    if (placed) {
      const rm = document.createElement('div');
      rm.style.fontSize = '10px';
      rm.style.opacity = '0.7';
      rm.style.marginTop = '4px';
      rm.textContent = 'Klik untuk mengembalikan';
      btn.appendChild(rm);
    }
    return btn;
  }

  private finishBudget(): void {
    this.clearTimer();
    const remaining = this.computeRemainingSaldo();
    const correctCount = this.mek.item.filter(
      (item) => this.budgetPlacements.get(item.id) === String(item.jawabanBenar),
    ).length;

    const rules = this.mek.efekHasil ?? [];
    let matched = rules[rules.length - 1];
    for (const r of rules) {
      const okSaldo = r.harusSaldoTidakMinus ? remaining >= 0 : true;
      if (correctCount >= r.minBenar && correctCount <= r.maxBenar && okSaldo) {
        matched = r;
        break;
      }
    }

    const subtitle = `${correctCount} dari ${this.mek.item.length} benar · sisa saldo ${formatRupiah(remaining)}`;
    this.applyResultAndRender(
      correctCount,
      subtitle,
      matched?.pesan ?? '',
      matched?.efek ?? {},
      this.budgetPlacements,
    );
  }

  private applyResultAndRender(
    _correctCount: number,
    headline: string,
    summaryMsg: string,
    efek: EfekPerubahan,
    answers: Map<string, string>,
  ): void {
    const state = getGameState();
    let delta: Record<string, number> = {};
    if (state) {
      const before = { ...state.getSnapshot().indikator };
      state.terapkanEfek(efek, this.mek.id);
      const after = state.getSnapshot().indikator;
      delta = computeActualDelta(before, after, efek);
      persistCurrentState();
    }

    const stage = clearUiStage();
    const bg = document.createElement('div');
    bg.className = 'nf-full-bg';

    bg.appendChild(
      createChapterBadge(
        this.mek.tipe === 'budget' ? 'HASIL MEKANIK 2' : 'HASIL MEKANIK 1',
        this.mek.judul,
      ),
    );
    bg.appendChild(createHudBar(this.gameData, delta));

    const shell = document.createElement('div');
    shell.className = 'nf-minigame-shell';

    const top = document.createElement('div');
    top.style.display = 'flex';
    top.style.alignItems = 'center';
    top.style.justifyContent = 'space-between';
    top.style.gap = '16px';
    top.style.flexWrap = 'wrap';

    const left = document.createElement('div');
    const h = document.createElement('div');
    h.style.fontSize = '26px';
    h.style.fontWeight = '900';
    h.textContent = headline;
    const p = document.createElement('div');
    p.style.fontSize = '14px';
    p.style.opacity = '0.88';
    p.style.marginTop = '4px';
    p.textContent = summaryMsg;
    left.append(h, p, createEffectChips(this.gameData, delta));
    top.appendChild(left);
    shell.appendChild(top);

    const catLabelMap = new Map(
      (this.mek.kategori ?? []).map((c) => [c.id, c.label]),
    );
    const list = document.createElement('div');
    list.className = 'nf-review-list';
    for (const item of this.mek.item) {
      const userAns = answers.get(item.id);
      const rightAns = String(item.jawabanBenar);
      const isOk = userAns === rightAns;

      const row = document.createElement('div');
      row.className = 'nf-review-row';

      const colText = document.createElement('div');
      const title = document.createElement('div');
      title.style.fontWeight = '700';
      title.textContent = `${item.pengirim ? `${item.pengirim}: ` : ''}${item.pertanyaan}${item.harga ? ` (${formatRupiah(item.harga)})` : ''}`;
      const exp = document.createElement('div');
      exp.style.fontSize = '12px';
      exp.style.opacity = '0.78';
      exp.style.marginTop = '3px';
      exp.textContent = item.penjelasan ?? '';
      colText.append(title, exp);

      const rightCol = document.createElement('div');
      rightCol.style.display = 'flex';
      rightCol.style.flexDirection = 'column';
      rightCol.style.alignItems = 'flex-end';
      rightCol.style.gap = '4px';
      const badge = document.createElement('span');
      badge.className = `nf-review-badge ${isOk ? 'ok' : 'no'}`;
      badge.textContent = `${isOk ? '✓ Benar' : '✗ Kurang tepat'} · ${catLabelMap.get(rightAns) ?? rightAns}`;
      rightCol.appendChild(badge);
      if (!isOk && userAns) {
        const yours = document.createElement('span');
        yours.style.fontSize = '11px';
        yours.style.opacity = '0.7';
        yours.textContent = `Pilihanmu: ${catLabelMap.get(userAns) ?? userAns}`;
        rightCol.appendChild(yours);
      }

      row.append(colText, rightCol);
      list.appendChild(row);
    }
    shell.appendChild(list);

    const footer = document.createElement('div');
    footer.className = 'nf-panel-footer';
    const nextBtn = document.createElement('button');
    nextBtn.className = 'nf-btn nf-btn-primary';
    nextBtn.textContent = 'Lanjut →';
    nextBtn.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      goToTarget(this, this.mek.lanjutKe ?? 'ending');
    });
    footer.appendChild(nextBtn);
    shell.appendChild(footer);

    bg.appendChild(shell);
    stage.appendChild(bg);
    const qaBadge = createQaIdBadge(this.mek.id);
    if (qaBadge) stage.appendChild(qaBadge);
  }
}
