import type Phaser from 'phaser';
import './qaDebug.css';
import { planSceneJump } from './qaHelpers.ts';
import { validateGameData } from './validator.ts';
import type {
  GblDebugState,
  PosisiAlur,
  QaDebugController,
  QaJumpPayload,
  ValidationIssue,
  ValidationResult,
} from '../types/index.ts';

type QaTabId = 'validasi' | 'state' | 'alur' | 'alat';

interface IndikatorControlRefs {
  min: number;
  max: number;
  badge: HTMLSpanElement;
  minusBtn: HTMLButtonElement;
  slider: HTMLInputElement;
  plusBtn: HTMLButtonElement;
}

interface StateTabRefs {
  indikatorControls: Map<string, IndikatorControlRefs>;
  flagListContainer: HTMLDivElement;
  flagCheckboxes: Map<string, HTMLInputElement>;
  renderedFlagSignature: string;
  endingContainer: HTMLDivElement;
}

interface QaOverlaySession {
  game: Phaser.Game;
  debugState: GblDebugState;
  activeTab: QaTabId;
  isOpen: boolean;
  notice: string;
  unsubscribeState: (() => void) | null;
  stateTabRefs: StateTabRefs | null;
  alurPosisiEl: HTMLParagraphElement | null;
  root: HTMLDivElement;
  toggleBtn: HTMLButtonElement;
  drawer: HTMLElement;
  noticeEl: HTMLDivElement;
  bodyEl: HTMLDivElement;
  tabButtons: Map<QaTabId, HTMLButtonElement>;
  controller: QaDebugController;
}

let activeSession: QaOverlaySession | null = null;
let keydownBound = false;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function findTargetData(
  debugState: GblDebugState,
  tipe: PosisiAlur['tipe'],
  id: string,
): unknown {
  if (tipe === 'bab') {
    return Object.values(debugState.data.bab).find((b) => b.id === id);
  }
  if (tipe === 'mekanik') {
    return Object.values(debugState.data.mekanik).find((m) => m.id === id);
  }
  if (tipe === 'ending') {
    return debugState.data.game.ending.find((e) => e.id === id);
  }
  return undefined;
}

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined) {
    el.textContent = text;
  }
  return el;
}

function getSceneStatus(scene: Phaser.Scene): string {
  if (scene.sys.isActive()) return 'active';
  if (scene.sys.isPaused()) return 'paused';
  if (scene.sys.isSleeping()) return 'sleeping';
  return 'stopped';
}

function renderIssueList(
  issues: ValidationIssue[],
  isWarning: boolean,
): HTMLUListElement {
  const ul = createEl('ul', 'gbl-qa-issue-list');
  for (const issue of issues) {
    const li = createEl(
      'li',
      isWarning ? 'gbl-qa-issue gbl-qa-issue--warn' : 'gbl-qa-issue',
    );
    const badge = createEl(
      'span',
      isWarning
        ? 'gbl-qa-badge gbl-qa-badge--warn'
        : 'gbl-qa-badge gbl-qa-badge--err',
      issue.kategori,
    );
    const msg = createEl('span', '', ` ${issue.pesan}`);
    li.append(badge, msg);
    if (issue.lokasi) {
      li.append(createEl('span', 'gbl-qa-issue-loc', issue.lokasi));
    }
    ul.append(li);
  }
  return ul;
}

function renderToggleButton(session: QaOverlaySession): void {
  const { valid, errors } = session.debugState.validasi;
  session.toggleBtn.replaceChildren();

  const dot = createEl(
    'span',
    valid ? 'gbl-qa-dot gbl-qa-dot--valid' : 'gbl-qa-dot gbl-qa-dot--error',
  );
  const label = createEl(
    'span',
    '',
    valid ? 'QA • VALID' : `QA • ${errors.length} ERROR`,
  );
  const kbd = createEl('span', 'gbl-qa-kbd', 'F9');

  session.toggleBtn.append(dot, label, kbd);
  session.toggleBtn.setAttribute('aria-expanded', String(session.isOpen));
}

function setNotice(session: QaOverlaySession, message: string): void {
  session.notice = message;
  session.noticeEl.textContent = message;
  session.noticeEl.hidden = message.trim() === '';
}

function renderValidasiTab(session: QaOverlaySession): void {
  const { validasi, waktuValidasi } = session.debugState;
  const { ringkasan } = validasi;

  const summarySection = createEl('section', 'gbl-qa-section');
  const head = createEl('div', 'gbl-qa-section-head');
  head.append(
    createEl('h4', 'gbl-qa-section-title', 'Ringkasan Validator'),
    createEl(
      'span',
      validasi.valid
        ? 'gbl-qa-badge gbl-qa-badge--ok'
        : 'gbl-qa-badge gbl-qa-badge--err',
      validasi.valid ? 'VALID' : `${validasi.errors.length} ERROR`,
    ),
  );

  const stats = createEl('div', 'gbl-qa-stats');
  const statItems: Array<[string, string]> = [
    ['Total ID', String(ringkasan.totalId)],
    ['Target lanjutKe', String(ringkasan.totalLanjutKe)],
    ['Ending', String(ringkasan.totalEnding)],
    ['Referensi Aset', String(ringkasan.totalAset)],
  ];
  for (const [label, value] of statItems) {
    const card = createEl('div', 'gbl-qa-stat');
    card.append(
      createEl('div', 'gbl-qa-stat-label', label),
      createEl('div', 'gbl-qa-stat-value', value),
    );
    stats.append(card);
  }

  const timeInfo = createEl(
    'p',
    'gbl-qa-muted',
    `Terakhir dicek: ${new Date(waktuValidasi).toLocaleTimeString('id-ID')}`,
  );

  const revalidateBtn = createEl(
    'button',
    'gbl-qa-btn gbl-qa-btn--primary',
    'Validasi Ulang',
  );
  revalidateBtn.type = 'button';
  revalidateBtn.addEventListener('click', () => {
    const result = session.controller.validasiUlang();
    setNotice(
      session,
      result.valid
        ? 'Validasi ulang selesai: semua pemeriksaan lolos.'
        : `Validasi ulang menemukan ${result.errors.length} error.`,
    );
  });

  summarySection.append(head, stats, timeInfo, revalidateBtn);
  session.bodyEl.append(summarySection);

  const errSection = createEl('section', 'gbl-qa-section');
  errSection.append(
    createEl(
      'h4',
      'gbl-qa-section-title',
      `Error (${validasi.errors.length})`,
    ),
  );
  if (validasi.errors.length === 0) {
    errSection.append(
      createEl('p', 'gbl-qa-muted', 'Tidak ada error validasi JSON.'),
    );
  } else {
    errSection.append(renderIssueList(validasi.errors, false));
  }
  session.bodyEl.append(errSection);

  const warnSection = createEl('section', 'gbl-qa-section');
  warnSection.append(
    createEl(
      'h4',
      'gbl-qa-section-title',
      `Peringatan (${validasi.warnings.length})`,
    ),
  );
  if (validasi.warnings.length === 0) {
    warnSection.append(createEl('p', 'gbl-qa-muted', 'Tidak ada peringatan.'));
  } else {
    warnSection.append(renderIssueList(validasi.warnings, true));
  }
  session.bodyEl.append(warnSection);
}

function renderFlagListInPlace(
  session: QaOverlaySession,
  refs: StateTabRefs,
): void {
  const store = session.debugState.state;
  if (!store) return;
  const snapshot = store.getSnapshot();
  const flagEntries = Object.entries(snapshot.flag);
  const signature = flagEntries.map(([k]) => k).join('\0');

  if (signature === refs.renderedFlagSignature) {
    for (const [flagId, val] of flagEntries) {
      const cb = refs.flagCheckboxes.get(flagId);
      if (cb && cb.checked !== val) {
        cb.checked = val;
      }
    }
    return;
  }

  refs.renderedFlagSignature = signature;
  refs.flagCheckboxes.clear();
  refs.flagListContainer.replaceChildren();

  if (flagEntries.length === 0) {
    refs.flagListContainer.append(
      createEl('p', 'gbl-qa-muted', 'Belum ada flag aktif di state.'),
    );
    return;
  }

  for (const [flagId, val] of flagEntries) {
    const row = createEl('div', 'gbl-qa-row');
    const label = createEl('label', 'gbl-qa-row-label');
    label.style.display = 'flex';
    label.style.alignItems = 'center';
    label.style.gap = '8px';
    label.style.cursor = 'pointer';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = val;
    checkbox.addEventListener('change', () => {
      store.setFlag(flagId, checkbox.checked, 'qa');
    });
    refs.flagCheckboxes.set(flagId, checkbox);

    label.append(checkbox, document.createTextNode(flagId));

    const delBtn = createEl('button', 'gbl-qa-btn gbl-qa-btn--sm', 'Hapus');
    delBtn.type = 'button';
    delBtn.addEventListener('click', () => {
      store.hapusFlag(flagId, 'qa');
    });

    row.append(label, delBtn);
    refs.flagListContainer.append(row);
  }
}

function renderEndingCardInPlace(
  session: QaOverlaySession,
  refs: StateTabRefs,
): void {
  const store = session.debugState.state;
  refs.endingContainer.replaceChildren();
  if (!store) return;

  const hasilEnding = store.evaluasiEnding();
  if (!hasilEnding) {
    refs.endingContainer.append(
      createEl(
        'p',
        'gbl-qa-muted',
        'Belum ada ending yang syaratnya terpenuhi pada state saat ini.',
      ),
    );
    return;
  }

  const card = createEl('div', 'gbl-qa-ending-card');
  card.append(
    createEl(
      'div',
      'gbl-qa-row-label',
      `${hasilEnding.ending.id} — ${hasilEnding.ending.judul}`,
    ),
    createEl(
      'div',
      'gbl-qa-row-meta',
      `Debrief: ${hasilEnding.ending.debriefId}`,
    ),
  );
  if (hasilEnding.debrief) {
    card.append(createEl('p', 'gbl-qa-muted', hasilEnding.debrief.refleksi));
  }
  refs.endingContainer.append(card);
}

/**
 * Memperbarui nilai kontrol tab State dan posisi alur secara in-place
 * agar slider, tombol, dan input fokus tidak terputus saat state berubah.
 */
function syncLiveStateUi(session: QaOverlaySession): void {
  const store = session.debugState.state;
  if (!store || !session.isOpen) return;

  const snapshot = store.getSnapshot();

  if (session.activeTab === 'state' && session.stateTabRefs) {
    const refs = session.stateTabRefs;
    for (const [indId, ctrl] of refs.indikatorControls.entries()) {
      const currentVal = snapshot.indikator[indId] ?? ctrl.min;
      ctrl.badge.textContent = `${currentVal} / ${ctrl.max}`;
      if (ctrl.slider.value !== String(currentVal)) {
        ctrl.slider.value = String(currentVal);
      }
      ctrl.minusBtn.disabled = currentVal <= ctrl.min;
      ctrl.plusBtn.disabled = currentVal >= ctrl.max;
    }

    renderFlagListInPlace(session, refs);
    renderEndingCardInPlace(session, refs);
  } else if (session.activeTab === 'alur' && session.alurPosisiEl) {
    session.alurPosisiEl.textContent = `Posisi state saat ini: ${snapshot.posisi.tipe} / ${snapshot.posisi.id}`;
  }
}

function renderStateTab(session: QaOverlaySession): void {
  const store = session.debugState.state;
  if (!store) {
    const empty = createEl('section', 'gbl-qa-section');
    empty.append(
      createEl('p', 'gbl-qa-muted', 'State gim belum diinisialisasi.'),
    );
    session.bodyEl.append(empty);
    return;
  }

  const snapshot = store.getSnapshot();
  const gameData = store.getGameData();
  const indikatorControls = new Map<string, IndikatorControlRefs>();

  // Indikator (0-5)
  const indSection = createEl('section', 'gbl-qa-section');
  const indHead = createEl('div', 'gbl-qa-section-head');
  indHead.append(createEl('h4', 'gbl-qa-section-title', 'Indikator (0–5)'));
  const resetBtn = createEl(
    'button',
    'gbl-qa-btn gbl-qa-btn--danger gbl-qa-btn--sm',
    'Reset State',
  );
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', () => {
    store.reset('qa');
    setNotice(session, 'State dikembalikan ke nilai awal game.json.');
  });
  indHead.append(resetBtn);
  indSection.append(indHead);

  for (const ind of gameData.indikator) {
    const min = ind.min ?? 0;
    const max = ind.max ?? 5;
    const currentVal = snapshot.indikator[ind.id] ?? ind.nilaiAwal;

    const row = createEl('div', 'gbl-qa-indikator-row');
    const top = createEl('div', 'gbl-qa-indikator-top');
    const labelText =
      ind.nama && ind.nama !== '[teks]' ? `${ind.nama} (${ind.id})` : ind.id;
    const badge = createEl(
      'span',
      'gbl-qa-badge gbl-qa-badge--info',
      `${currentVal} / ${max}`,
    );
    top.append(createEl('span', 'gbl-qa-indikator-name', labelText), badge);

    const controls = createEl('div', 'gbl-qa-indikator-controls');
    const minusBtn = createEl('button', 'gbl-qa-btn gbl-qa-btn--sm', '−');
    minusBtn.type = 'button';
    minusBtn.disabled = currentVal <= min;
    minusBtn.addEventListener('click', () => {
      store.ubahIndikator(ind.id, -1, 'qa');
    });

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = String(min);
    slider.max = String(max);
    slider.step = '1';
    slider.value = String(currentVal);
    slider.addEventListener('input', () => {
      store.setIndikator(ind.id, Number(slider.value), 'qa');
    });

    const plusBtn = createEl('button', 'gbl-qa-btn gbl-qa-btn--sm', '+');
    plusBtn.type = 'button';
    plusBtn.disabled = currentVal >= max;
    plusBtn.addEventListener('click', () => {
      store.ubahIndikator(ind.id, 1, 'qa');
    });

    indikatorControls.set(ind.id, {
      min,
      max,
      badge,
      minusBtn,
      slider,
      plusBtn,
    });

    controls.append(minusBtn, slider, plusBtn);
    row.append(top, controls);
    indSection.append(row);
  }
  session.bodyEl.append(indSection);

  // Flag
  const flagSection = createEl('section', 'gbl-qa-section');
  flagSection.append(createEl('h4', 'gbl-qa-section-title', 'Flag'));

  const flagListContainer = createEl('div');
  flagListContainer.style.display = 'flex';
  flagListContainer.style.flexDirection = 'column';
  flagListContainer.style.gap = '6px';
  flagSection.append(flagListContainer);

  const flagForm = createEl('form', 'gbl-qa-form');
  const flagInput = createEl('input', 'gbl-qa-input');
  flagInput.type = 'text';
  flagInput.placeholder = 'Tambah flag uji (mis. sudah_lapor)';
  const addFlagBtn = createEl('button', 'gbl-qa-btn gbl-qa-btn--sm', 'Tambah');
  addFlagBtn.type = 'submit';
  flagForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const nama = flagInput.value.trim();
    if (!nama) return;
    store.setFlag(nama, true, 'qa');
    flagInput.value = '';
    setNotice(session, `Flag "${nama}" diset ke true.`);
  });
  flagForm.append(flagInput, addFlagBtn);
  flagSection.append(flagForm);
  session.bodyEl.append(flagSection);

  // Simulasi Ending Aktif
  const endingSection = createEl('section', 'gbl-qa-section');
  endingSection.append(
    createEl('h4', 'gbl-qa-section-title', 'Simulasi Ending Aktif'),
  );
  const endingContainer = createEl('div');
  endingSection.append(endingContainer);
  session.bodyEl.append(endingSection);

  session.stateTabRefs = {
    indikatorControls,
    flagListContainer,
    flagCheckboxes: new Map<string, HTMLInputElement>(),
    renderedFlagSignature: '__uninitialized__',
    endingContainer,
  };

  renderFlagListInPlace(session, session.stateTabRefs);
  renderEndingCardInPlace(session, session.stateTabRefs);
}

function renderAlurTab(session: QaOverlaySession): void {
  const store = session.debugState.state;
  const posisi = store?.getSnapshot().posisi;

  // Posisi QA & Scene Phaser
  const sceneSection = createEl('section', 'gbl-qa-section');
  sceneSection.append(createEl('h4', 'gbl-qa-section-title', 'Scene Phaser'));
  if (posisi) {
    const posisiEl = createEl(
      'p',
      'gbl-qa-muted',
      `Posisi state saat ini: ${posisi.tipe} / ${posisi.id}`,
    );
    session.alurPosisiEl = posisiEl;
    sceneSection.append(posisiEl);
  }

  for (const scene of session.game.scene.scenes) {
    const key = scene.sys.settings.key;
    const status = getSceneStatus(scene);
    const row = createEl('div', 'gbl-qa-row');
    const main = createEl('div', 'gbl-qa-row-main');
    main.append(
      createEl('span', 'gbl-qa-row-label', key),
      createEl('span', 'gbl-qa-row-meta', `Status: ${status}`),
    );

    const actionBtn = createEl(
      'button',
      'gbl-qa-btn gbl-qa-btn--sm',
      status === 'active' ? 'Restart' : 'Mulai',
    );
    actionBtn.type = 'button';
    actionBtn.addEventListener('click', () => {
      if (status === 'active') {
        scene.scene.restart();
      } else {
        session.game.scene.start(key);
      }
      setNotice(session, `Scene "${key}" dijalankan.`);
      renderPanel(session);
    });

    row.append(main, actionBtn);
    sceneSection.append(row);
  }
  session.bodyEl.append(sceneSection);

  // Target Alur dari JSON
  const targetSection = createEl('section', 'gbl-qa-section');
  targetSection.append(
    createEl('h4', 'gbl-qa-section-title', 'Lompat Target JSON'),
  );

  const targets: Array<{ tipe: PosisiAlur['tipe']; id: string; label: string }> =
    [];
  for (const bab of Object.values(session.debugState.data.bab)) {
    targets.push({
      tipe: 'bab',
      id: bab.id,
      label: `Bab • ${bab.id}`,
    });
  }
  for (const mek of Object.values(session.debugState.data.mekanik)) {
    targets.push({
      tipe: 'mekanik',
      id: mek.id,
      label: `Mekanik • ${mek.id}`,
    });
  }
  for (const end of session.debugState.data.game.ending) {
    targets.push({
      tipe: 'ending',
      id: end.id,
      label: `Ending • ${end.id}`,
    });
  }

  for (const target of targets) {
    const row = createEl('div', 'gbl-qa-row');
    const main = createEl('div', 'gbl-qa-row-main');
    main.append(createEl('span', 'gbl-qa-row-label', target.label));
    const btn = createEl(
      'button',
      'gbl-qa-btn gbl-qa-btn--primary gbl-qa-btn--sm',
      'Lompat QA',
    );
    btn.type = 'button';
    btn.addEventListener('click', () => {
      const msg = session.controller.lompatKe(target.tipe, target.id);
      setNotice(session, msg);
      renderPanel(session);
    });
    row.append(main, btn);
    targetSection.append(row);
  }
  session.bodyEl.append(targetSection);
}

function renderAlatTab(session: QaOverlaySession): void {
  const toolSection = createEl('section', 'gbl-qa-section');
  toolSection.append(
    createEl('h4', 'gbl-qa-section-title', 'Utilitas Developer & QA'),
  );

  const col = createEl('div', 'gbl-qa-actions-col');

  const spriteLink = createEl(
    'a',
    'gbl-qa-btn gbl-qa-btn--primary',
    'Buka Alat Perakit Sprite (/sprite-tool.html)',
  );
  spriteLink.href = '/sprite-tool.html';
  spriteLink.target = '_blank';
  spriteLink.rel = 'noopener noreferrer';

  const copyBtn = createEl(
    'button',
    'gbl-qa-btn',
    'Salin Snapshot QA (JSON)',
  );
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', async () => {
    const payload = {
      waktuValidasi: session.debugState.waktuValidasi,
      valid: session.debugState.validasi.valid,
      ringkasan: session.debugState.validasi.ringkasan,
      errors: session.debugState.validasi.errors,
      warnings: session.debugState.validasi.warnings,
      state: session.debugState.state?.getSnapshot() ?? null,
      endingAktif:
        session.debugState.state?.evaluasiEnding()?.ending.id ?? null,
    };
    const serialized = JSON.stringify(payload, null, 2);
    try {
      await navigator.clipboard.writeText(serialized);
      setNotice(session, 'Snapshot QA (JSON) berhasil disalin ke clipboard.');
    } catch {
      console.info('[GBL QA Snapshot]', payload);
      setNotice(
        session,
        'Clipboard diblokir browser; snapshot QA dicetak ke Console DevTools.',
      );
    }
  });

  col.append(spriteLink, copyBtn);
  toolSection.append(
    col,
    createEl(
      'p',
      'gbl-qa-muted',
      'Tip: gunakan tombol F9 kapan saja untuk membuka/melipat panel QA ini, atau akses window.__GBL_DEBUG__ dari Console.',
    ),
  );
  session.bodyEl.append(toolSection);
}

function renderPanel(session: QaOverlaySession): void {
  renderToggleButton(session);
  session.drawer.hidden = !session.isOpen;

  for (const [tabId, btn] of session.tabButtons.entries()) {
    btn.classList.toggle('gbl-qa-tab--active', tabId === session.activeTab);
  }

  session.stateTabRefs = null;
  session.alurPosisiEl = null;

  if (!session.isOpen) {
    return;
  }

  session.bodyEl.replaceChildren();
  switch (session.activeTab) {
    case 'validasi':
      renderValidasiTab(session);
      break;
    case 'state':
      renderStateTab(session);
      break;
    case 'alur':
      renderAlurTab(session);
      break;
    case 'alat':
      renderAlatTab(session);
      break;
  }
}

function attachStateSubscription(session: QaOverlaySession): void {
  if (session.unsubscribeState) {
    session.unsubscribeState();
    session.unsubscribeState = null;
  }
  if (session.debugState.state) {
    session.unsubscribeState = session.debugState.state.subscribe(() => {
      syncLiveStateUi(session);
    });
  }
}

/**
 * Memasang panel overlay QA Debug Mode (?qa=1) secara idempotent di atas canvas Phaser.
 * Jika BootScene dijalankan ulang, binding diperbarui tanpa menggandakan elemen DOM maupun listener keyboard.
 */
export function mountQaDebugOverlay(
  game: Phaser.Game,
  debugState: GblDebugState,
): QaDebugController {
  if (activeSession && document.body.contains(activeSession.root)) {
    activeSession.game = game;
    activeSession.debugState = debugState;
    attachStateSubscription(activeSession);
    renderPanel(activeSession);
    return activeSession.controller;
  }

  if (activeSession?.unsubscribeState) {
    activeSession.unsubscribeState();
    activeSession.unsubscribeState = null;
  }

  const existing = document.getElementById('gbl-qa-root');
  if (existing) {
    existing.remove();
  }

  const root = createEl('div');
  root.id = 'gbl-qa-root';

  const toggleBtn = createEl('button', 'gbl-qa-toggle');
  toggleBtn.type = 'button';

  const drawer = createEl('aside', 'gbl-qa-drawer');
  drawer.setAttribute('aria-label', 'Panel QA Debug Mode');
  drawer.hidden = true;

  const header = createEl('div', 'gbl-qa-header');
  const titleWrap = createEl('div');
  titleWrap.append(
    createEl('h3', 'gbl-qa-title', 'QA Debug Mode (?qa=1)'),
    createEl('div', 'gbl-qa-subtitle', 'gbl-starter-a • Track A'),
  );
  const closeBtn = createEl('button', 'gbl-qa-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Tutup panel QA');
  header.append(titleWrap, closeBtn);

  const tabsBar = createEl('div', 'gbl-qa-tabs');
  const tabDefs: Array<[QaTabId, string]> = [
    ['validasi', 'Validasi'],
    ['state', 'State'],
    ['alur', 'Alur'],
    ['alat', 'Alat'],
  ];
  const tabButtons = new Map<QaTabId, HTMLButtonElement>();
  for (const [id, label] of tabDefs) {
    const btn = createEl('button', 'gbl-qa-tab', label);
    btn.type = 'button';
    tabsBar.append(btn);
    tabButtons.set(id, btn);
  }

  const noticeEl = createEl('div', 'gbl-qa-notice');
  noticeEl.hidden = true;

  const bodyEl = createEl('div', 'gbl-qa-body');

  drawer.append(header, tabsBar, noticeEl, bodyEl);
  root.append(toggleBtn, drawer);
  document.body.append(root);

  const controller: QaDebugController = {
    bukaPanel(): void {
      if (!activeSession) return;
      activeSession.isOpen = true;
      renderPanel(activeSession);
    },
    tutupPanel(): void {
      if (!activeSession) return;
      activeSession.isOpen = false;
      renderPanel(activeSession);
    },
    togglePanel(): void {
      if (!activeSession) return;
      activeSession.isOpen = !activeSession.isOpen;
      renderPanel(activeSession);
    },
    lompatKe(tipe: PosisiAlur['tipe'], id: string): string {
      if (!activeSession) return 'QA panel belum aktif.';
      const targetData = findTargetData(activeSession.debugState, tipe, id);
      activeSession.debugState.state?.setPosisi({ tipe, id }, 'qa:jump');

      const payload: QaJumpPayload = { tipe, id, data: targetData };
      activeSession.game.events.emit('qa:jump', payload);

      const summaries = activeSession.game.scene.scenes.map((scene) => ({
        key: scene.sys.settings.key,
        active: scene.sys.isActive(),
        paused: scene.sys.isPaused(),
        sleeping: scene.sys.isSleeping(),
      }));
      const plan = planSceneJump(summaries, tipe, id);

      if (plan.targetSceneKey) {
        for (const stopKey of plan.scenesToStop) {
          activeSession.game.scene.stop(stopKey);
        }
        activeSession.game.scene.start(plan.targetSceneKey, {
          targetId: id,
          fromQa: true,
          data: targetData,
        });
        return `Berpindah ke scene "${plan.targetSceneKey}" (target: ${tipe}/${id}).`;
      }

      return `Posisi QA diset ke ${tipe}/${id} & event "qa:jump" dipancarkan (scene target belum terdaftar di starter).`;
    },
    validasiUlang(): ValidationResult {
      if (!activeSession) {
        return debugState.validasi;
      }
      const { data } = activeSession.debugState;
      const result = validateGameData({
        game: data.game,
        bab: Object.values(data.bab),
        mekanik: Object.values(data.mekanik),
      });
      activeSession.debugState.validasi = result;
      activeSession.debugState.waktuValidasi = new Date().toISOString();
      renderPanel(activeSession);
      return result;
    },
  };

  activeSession = {
    game,
    debugState,
    activeTab: 'validasi',
    isOpen: false,
    notice: '',
    unsubscribeState: null,
    stateTabRefs: null,
    alurPosisiEl: null,
    root,
    toggleBtn,
    drawer,
    noticeEl,
    bodyEl,
    tabButtons,
    controller,
  };

  toggleBtn.addEventListener('click', () => controller.togglePanel());
  closeBtn.addEventListener('click', () => controller.tutupPanel());

  for (const [id, btn] of tabButtons.entries()) {
    btn.addEventListener('click', () => {
      if (!activeSession) return;
      activeSession.activeTab = id;
      renderPanel(activeSession);
    });
  }

  if (!keydownBound) {
    keydownBound = true;
    window.addEventListener('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'F9' && activeSession && !isTypingTarget(ev.target)) {
        ev.preventDefault();
        activeSession.controller.togglePanel();
      }
    });
  }

  attachStateSubscription(activeSession);
  renderPanel(activeSession);
  return controller;
}
