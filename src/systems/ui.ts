import type { EfekPerubahan, GameData, SyaratKondisi } from '../types/index.ts';
import { getGameState } from './state.ts';

let uiRootEl: HTMLDivElement | null = null;
let stageEl: HTMLDivElement | null = null;
let resizeBound = false;

export function formatRupiah(nominal: number): string {
  const neg = nominal < 0;
  const abs = Math.abs(Math.round(nominal));
  return `${neg ? '-' : ''}Rp${abs.toLocaleString('id-ID')}`;
}

export function isQaMode(): boolean {
  return new URLSearchParams(window.location.search).get('qa') === '1';
}

export function hasSyaratCondition(syarat?: SyaratKondisi): boolean {
  if (!syarat) return false;
  const hasInd =
    syarat.indikator !== undefined && Object.keys(syarat.indikator).length > 0;
  const hasFlag =
    syarat.flag !== undefined && Object.keys(syarat.flag).length > 0;
  const hasMin = syarat.minimalIndikator !== undefined;
  return hasInd || hasFlag || hasMin;
}

function fitStage(): void {
  if (!stageEl) return;
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stageEl.style.transform = `scale(${scale})`;
}

/**
 * Mengambil root lapisan DOM NAT-FOMO (1280x720 yang discale presisi di atas canvas Phaser).
 */
export function getUiStage(): HTMLDivElement {
  if (!uiRootEl) {
    const app = document.getElementById('app') ?? document.body;
    uiRootEl = document.createElement('div');
    uiRootEl.id = 'nf-overlay-root';
    stageEl = document.createElement('div');
    stageEl.id = 'nf-stage';
    uiRootEl.appendChild(stageEl);
    app.appendChild(uiRootEl);
  }
  if (!resizeBound) {
    window.addEventListener('resize', fitStage);
    resizeBound = true;
  }
  fitStage();
  return stageEl!;
}

export function clearUiStage(): HTMLDivElement {
  const stage = getUiStage();
  stage.innerHTML = '';
  return stage;
}

export function createQaIdBadge(id: string): HTMLDivElement | null {
  if (!isQaMode()) return null;
  const badge = document.createElement('div');
  badge.className = 'nf-qa-id-badge';
  badge.textContent = `ID: ${id}`;
  return badge;
}

export function createChapterBadge(kicker: string, title: string): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'nf-chap';
  const k = document.createElement('div');
  k.className = 'nf-kick';
  k.textContent = kicker;
  const t = document.createElement('div');
  t.className = 'nf-chap-title';
  t.textContent = title;
  box.append(k, t);
  return box;
}

export function createHudBar(
  gameData: GameData,
  highlightDelta: Record<string, number> = {},
): HTMLDivElement {
  const state = getGameState();
  const snap = state?.getSnapshot();
  const hud = document.createElement('div');
  hud.className = 'nf-hud';

  for (const ind of gameData.indikator) {
    const val = snap?.indikator[ind.id] ?? ind.nilaiAwal;
    const delta = highlightDelta[ind.id] ?? 0;
    const item = document.createElement('div');
    item.className = `nf-hi${delta > 0 ? ' is-up' : delta < 0 ? ' is-dn' : ''}`;
    item.title = `${ind.nama}: ${val} dari ${ind.max ?? 5}`;

    const nm = document.createElement('div');
    nm.className = 'nf-hi-name';
    const dot = document.createElement('span');
    dot.className = 'nf-ic';
    dot.style.background = ind.warna ?? '#fcd34d';
    const label = document.createElement('span');
    label.textContent = ind.nama;
    const num = document.createElement('span');
    num.className = 'nf-hi-num';
    num.textContent = `${val}`;
    nm.append(dot, label, num);

    const pips = document.createElement('div');
    pips.className = 'nf-pips';
    const max = ind.max ?? 5;
    for (let i = 0; i < max; i += 1) {
      const pip = document.createElement('i');
      if (i < val) {
        pip.className = 'on';
        pip.style.background = ind.warna ?? '#fcd34d';
      }
      pips.appendChild(pip);
    }

    item.append(nm, pips);
    hud.appendChild(item);
  }

  return hud;
}

export function createEffectChips(
  gameData: GameData,
  deltaMap: Record<string, number>,
  efekFlag?: Record<string, boolean>,
): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = 'nf-chips';

  const nameMap = new Map(gameData.indikator.map((i) => [i.id, i.nama]));
  let count = 0;

  for (const [id, delta] of Object.entries(deltaMap)) {
    if (delta === 0) continue;
    count += 1;
    const chip = document.createElement('span');
    chip.className = `nf-chip ${delta > 0 ? 'is-up' : 'is-dn'}`;
    chip.textContent = `${delta > 0 ? '▲' : '▼'} ${nameMap.get(id) ?? id} ${delta > 0 ? `+${delta}` : delta}`;
    wrap.appendChild(chip);
  }

  if (efekFlag) {
    for (const [flagId, val] of Object.entries(efekFlag)) {
      if (!val) continue;
      count += 1;
      const chip = document.createElement('span');
      chip.className = 'nf-chip is-flag';
      chip.textContent =
        flagId === 'belajar_bareng'
          ? '★ Janji belajar bareng tersimpan'
          : flagId === 'beli_tas'
            ? '★ Membeli tas (saldo Mekanik 2 berkurang)'
            : `★ ${flagId} aktif`;
      wrap.appendChild(chip);
    }
  }

  if (count === 0) {
    const neutral = document.createElement('span');
    neutral.className = 'nf-chip is-neutral';
    neutral.textContent = 'Indikator tidak berubah';
    wrap.appendChild(neutral);
  }

  return wrap;
}

export function computeActualDelta(
  before: Record<string, number>,
  after: Record<string, number>,
  efek?: EfekPerubahan,
): Record<string, number> {
  const delta: Record<string, number> = {};
  const keys = new Set([
    ...Object.keys(before),
    ...Object.keys(after),
    ...Object.keys(efek?.indikator ?? {}),
  ]);
  for (const k of keys) {
    const diff = (after[k] ?? 0) - (before[k] ?? 0);
    if (diff !== 0) delta[k] = diff;
  }
  return delta;
}
