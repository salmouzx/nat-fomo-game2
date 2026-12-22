import type { EfekPerubahan, GameData, SyaratKondisi } from '../types/index.ts';
import { getGameState } from './state.ts';

let uiRootEl: HTMLDivElement | null = null;
let stageEl: HTMLDivElement | null = null;
let resizeBound = false;

export const DUMMY_IMG: Record<string, string> = {
  op_01: '/assets/dummy/op_01.jpg',
  op_02: '/assets/dummy/op_02.jpg',
  op_03: '/assets/dummy/op_03.jpg',
  bg_kamar: '/assets/dummy/bg_kamar.jpg',
  bg_kelas: '/assets/dummy/bg_kelas.jpg',
  bg_publik: '/assets/dummy/bg_publik.jpg',
  bg_ulangan: '/assets/dummy/bg_ulangan.jpg',
  end_1: '/assets/dummy/end_1.jpg',
  end_2: '/assets/dummy/end_2.jpg',
  end_3: '/assets/dummy/end_3.jpg',
  por_naomi: '/assets/dummy/por_naomi.jpg',
  por_kenji: '/assets/dummy/por_kenji.jpg',
  por_mika: '/assets/dummy/por_mika.jpg',
  por_sachi: '/assets/dummy/por_sachi.jpg',
};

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

export function drawDummyScreen(innerHtml: string, qaId?: string): HTMLDivElement {
  const stage = getUiStage();
  const blobs =
    '<div class="nf-blob" style="left:-120px;top:-140px;width:420px;height:420px;background:radial-gradient(circle,rgba(252,211,77,.2),transparent 70%)"></div>' +
    '<div class="nf-blob" style="right:-160px;bottom:-200px;width:560px;height:560px;background:radial-gradient(circle,rgba(236,72,153,.26),transparent 70%)"></div>';
  const note = '<div class="nf-note">Dummy · ilustrasi draf AI</div>';
  const qaBadge =
    isQaMode() && qaId ? `<div class="nf-qa-id-badge">ID: ${escHtml(qaId)}</div>` : '';
  stage.innerHTML = `<div class="nf-fade">${blobs}${innerHtml}${note}${qaBadge}</div>`;
  return stage;
}

export function renderBgImg(imgKey: string): string {
  return `<div class="nf-bgimg" style="background-image:url(${DUMMY_IMG[imgKey] ?? ''})"></div>`;
}

export function renderPorImg(imgKey: string, style: string): string {
  return `<div class="nf-por" style="${style};background-image:url(${DUMMY_IMG[imgKey] ?? ''})"></div>`;
}

export function renderChapHtml(kicker: string, title: string): string {
  return `<div class="nf-chap"><div class="nf-kick">${escHtml(kicker)}</div><div class="b">${escHtml(title)}</div></div>`;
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
      const pips = Array.from({ length: max }, (_, i) => `<i class="${i < val ? 'on' : ''}"></i>`).join('');
      return `<div class="nf-hi${cls}" title="${escHtml(ind.nama)}: ${val} dari ${max}"><div class="nm"><span class="nf-ic" style="background:${ind.warna ?? '#fcd34d'}"></span>${escHtml(ind.nama)}</div><div class="nf-pips">${pips}</div></div>`;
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
    .map(
      ([k, v]) =>
        `<span class="nf-chg ${v > 0 ? 'nf-up2' : 'nf-dn2'}">${v > 0 ? '▲' : '▼'} ${escHtml(nameMap.get(k) ?? k)} ${v > 0 ? `+${v}` : v}</span>`,
    );
  return (
    parts.join('') ||
    '<span class="nf-chg" style="background:rgba(255,255,255,.15)">Indikator tidak berubah</span>'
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
