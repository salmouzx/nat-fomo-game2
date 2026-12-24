import type { EfekPerubahan, GameData, SyaratKondisi } from '../types/index.ts';
import { audioManager } from './audio.ts';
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

export function renderPauseBtnHtml(): string {
  return `<button class="nf-pause-btn" data-act="pause" aria-label="Jeda permainan" title="Jeda (Esc)">
    <svg width="20" height="22" viewBox="0 0 20 22" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="6" height="18" rx="2.5" fill="#ffffff"/>
      <rect x="12" y="2" width="6" height="18" rx="2.5" fill="#ffffff"/>
    </svg>
  </button>`;
}

export interface PauseOverlayCallbacks {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onClick?: () => void;
}

export function openPauseOverlay(
  stage: HTMLDivElement,
  contextLabel: string,
  callbacks: PauseOverlayCallbacks,
): () => void {
  const existing = stage.querySelector('#nf-pause-overlay');
  if (existing) existing.remove();

  const wrap = document.createElement('div');
  wrap.id = 'nf-pause-overlay';
  wrap.className = 'nf-pause-overlay';

  const current = audioManager.getSettings();
  wrap.innerHTML = `<div class="nf-dim"></div>
    <div class="nf-panel-gold" style="left:360px;top:156px;width:560px;padding:38px 36px 28px;z-index:2">
      <div class="nf-ribbon-purple">Jeda</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <div style="font-family:var(--nf-font-display);font-size:22px;font-weight:600;color:#fff">${escHtml(contextLabel)}</div>
        <div style="font-size:12px;font-weight:700;color:#ffd23e;letter-spacing:0.6px">PROGRES TERSIMPAN</div>
      </div>
      <div style="background:rgba(20,12,76,0.38);border:2px solid rgba(122,107,245,0.45);border-radius:14px;padding:14px 16px;margin-bottom:20px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:15px;font-weight:600">
          <span>Suara gim (BGM &amp; SFX)</span>
          <button class="nf-btn-blue" style="height:38px;font-size:14px;padding:0 18px" data-pause="mute">${current.muted ? 'Mati' : 'Aktif'}</button>
        </div>
        <div style="display:flex;align-items:center;gap:12px;font-size:13px;color:#dbe4ff">
          <span style="flex:none">Volume</span>
          <input type="range" min="0" max="100" value="${Math.round(current.volume * 100)}" id="nf-pause-vol" class="nf-range" />
          <b id="nf-pause-vol-lbl" style="width:40px;text-align:right;color:#ffd23e">${Math.round(current.volume * 100)}%</b>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px">
        <button class="nf-btn-teal" style="width:100%;height:50px" data-pause="resume">Lanjutkan</button>
        <div style="display:flex;gap:12px">
          <button class="nf-btn-blue" style="flex:1;height:48px;font-size:16px" data-pause="restart">Ulang bagian ini</button>
          <button class="nf-btn-blue" style="flex:1;height:48px;font-size:16px" data-pause="menu">Kembali ke menu</button>
        </div>
      </div>
    </div>`;

  stage.appendChild(wrap);

  const close = () => {
    wrap.remove();
  };

  wrap.querySelector('[data-pause="mute"]')?.addEventListener('click', (e) => {
    const next = !audioManager.getSettings().muted;
    audioManager.setMuted(next);
    (e.currentTarget as HTMLButtonElement).textContent = next ? 'Mati' : 'Aktif';
  });

  const rng = wrap.querySelector<HTMLInputElement>('#nf-pause-vol');
  const lbl = wrap.querySelector<HTMLElement>('#nf-pause-vol-lbl');
  rng?.addEventListener('input', () => {
    audioManager.setVolume(Number(rng.value) / 100);
    if (lbl) lbl.textContent = `${rng.value}%`;
  });

  wrap.querySelector('[data-pause="resume"]')?.addEventListener('click', () => {
    callbacks.onClick?.();
    close();
    callbacks.onResume();
  });

  wrap.querySelector('[data-pause="restart"]')?.addEventListener('click', () => {
    callbacks.onClick?.();
    close();
    callbacks.onRestart();
  });

  wrap.querySelector('[data-pause="menu"]')?.addEventListener('click', () => {
    callbacks.onClick?.();
    close();
    callbacks.onMenu();
  });

  return close;
}
