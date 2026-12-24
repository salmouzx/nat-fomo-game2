import type { EfekPerubahan, GameData, SyaratKondisi } from '../types/index.ts';
import { FIGMA_ASSETS, INDICATOR_ICON_MAP } from './figmaAssets.ts';
import { getGameState } from './state.ts';

let uiRootEl: HTMLDivElement | null = null;
let stageEl: HTMLDivElement | null = null;
let resizeBound = false;

export const DUMMY_IMG = FIGMA_ASSETS;

export function escHtml(s: unknown): string {
  return String(s).replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

export function formatRupiah(nominal: number): string {
  const neg = nominal < 0;
  const abs = Math.abs(Math.round(nominal));
  return `${neg ? '-' : ''}Rp${abs.toLocaleString('id-ID')}`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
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

export function getUiStage(): HTMLDivElement {
  if (!uiRootEl) {
    const app = document.getElementById('app') ?? document.body;
    uiRootEl = document.createElement('div');
    uiRootEl.id = 'nf-overlay-root';
    stageEl = document.createElement('div');
    stageEl.id = 'nf-stage';
    stageEl.setAttribute('aria-live', 'polite');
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

export function drawScreen(innerHtml: string, qaId?: string): HTMLDivElement {
  const stage = getUiStage();
  const qaBadge =
    isQaMode() && qaId ? `<div class="nf-qa-id-badge">ID: ${escHtml(qaId)}</div>` : '';
  stage.innerHTML = `<div class="nf-fade">${innerHtml}${qaBadge}</div>`;
  return stage;
}

export function renderBgImg(src: string): string {
  return `<div class="nf-bgimg" style="background-image:url(${src})"></div>`;
}

export function renderChapHtml(kicker: string, title: string): string {
  return `<div class="nf-chap"><div class="nf-chap-kick">${escHtml(kicker)}</div><div class="nf-chap-title">${escHtml(title)}</div></div>`;
}

export function renderHudHtml(
  gameData: GameData,
  highlightDelta: Record<string, number> = {},
): string {
  const state = getGameState();
  const snap = state?.getSnapshot();
  return `<div class="nf-hud">${gameData.indikator
    .map((ind) => {
      const val = snap?.indikator[ind.id] ?? ind.nilaiAwal;
      const delta = highlightDelta[ind.id] ?? 0;
      const cls = delta > 0 ? ' up' : delta < 0 ? ' dn' : '';
      const max = ind.max ?? 5;
      const iconUrl = INDICATOR_ICON_MAP[ind.id] ?? '';
      const pips = Array.from({ length: max }, (_, i) => `<i class="${i < val ? 'on' : ''}"></i>`).join('');
      return `<div class="nf-hi${cls}" title="${escHtml(ind.nama)}: ${val} dari ${max}"><div class="nf-hi-top"><img class="nf-hi-icon" src="${iconUrl}" alt="" /><span class="nf-hi-name">${escHtml(ind.nama)}</span></div><div class="nf-pips">${pips}</div></div>`;
    })
    .join('')}</div>`;
}

export function renderChipsHtml(
  gameData: GameData,
  deltaMap: Record<string, number>,
): string {
  const nameMap = new Map(gameData.indikator.map((i) => [i.id, i.nama]));
  const parts = Object.entries(deltaMap)
    .filter(([, v]) => v !== 0)
    .map(([k, v]) => {
      const isUp = v > 0;
      const arrowStyle = isUp ? '' : 'transform:rotate(180deg);filter:hue-rotate(150deg)';
      return `<span class="nf-stat-chip ${isUp ? 'up' : 'dn'}"><img src="${FIGMA_ASSETS.icon_arrow_up}" alt="" style="width:16px;height:16px;${arrowStyle}" />${escHtml(nameMap.get(k) ?? k)} ${isUp ? `+${v}` : v}</span>`;
    });
  return (
    parts.join('') ||
    '<span class="nf-stat-chip neu">Indikator tidak berubah</span>'
  );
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
