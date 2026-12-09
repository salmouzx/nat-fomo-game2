import './spriteAssembler.css';
import {
  buildIntegrationSnippets,
  buildPhaserAtlasJson,
  computeSpriteLayout,
  type SpriteAlignMode,
  type SpriteCellMode,
  type SpriteLayoutResult,
} from './spriteLayout.ts';

interface LoadedSpriteFrame {
  id: string;
  name: string;
  width: number;
  height: number;
  image: HTMLImageElement;
  previewSrc: string;
}

interface AssemblerState {
  frames: LoadedSpriteFrame[];
  key: string;
  columns: number;
  padding: number;
  cellMode: SpriteCellMode;
  cellWidth: number;
  cellHeight: number;
  align: SpriteAlignMode;
  showGrid: boolean;
  fps: number;
  zoom: number;
  playing: boolean;
  currentFrameIndex: number;
}

let frameCounter = 0;

function nextFrameId(): string {
  frameCounter += 1;
  return `frm_${Date.now()}_${frameCounter}`;
}

function loadImageFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca gambar'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Hasil pembacaan file bukan Data URL'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Membuat 4 frame karakter contoh (64x64) secara programatik di canvas
 * agar tim bisa langsung menguji animasi & export tanpa menyiapkan file PNG.
 */
async function createSampleFrames(): Promise<LoadedSpriteFrame[]> {
  const poses = [
    { name: 'karakter_idle_1', bobY: 0, armSwing: -2, legOffset: 0, blink: false },
    { name: 'karakter_idle_2', bobY: -2, armSwing: 3, legOffset: 3, blink: false },
    { name: 'karakter_idle_3', bobY: 0, armSwing: 1, legOffset: 0, blink: true },
    { name: 'karakter_idle_4', bobY: -2, armSwing: -3, legOffset: -3, blink: false },
  ];

  const results: LoadedSpriteFrame[] = [];
  for (const pose of poses) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    // Bayangan lantai
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.ellipse(32, 57, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const y = pose.bobY;

    // Kaki
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(23 + pose.legOffset, 44 + y, 7, 12);
    ctx.fillRect(34 - pose.legOffset, 44 + y, 7, 12);

    // Badan (baju indigo)
    ctx.fillStyle = '#4f46e5';
    ctx.fillRect(20, 26 + y, 24, 20);
    ctx.fillStyle = '#818cf8';
    ctx.fillRect(24, 28 + y, 16, 6);

    // Lengan
    ctx.fillStyle = '#f5d0a9';
    ctx.fillRect(14, 28 + y + pose.armSwing, 6, 13);
    ctx.fillRect(44, 28 + y - pose.armSwing, 6, 13);

    // Kepala
    ctx.fillStyle = '#fde6c4';
    ctx.fillRect(21, 10 + y, 22, 16);

    // Rambut
    ctx.fillStyle = '#312e81';
    ctx.fillRect(20, 8 + y, 24, 6);
    ctx.fillRect(20, 12 + y, 4, 5);

    // Mata & senyum
    ctx.fillStyle = '#0f172a';
    if (pose.blink) {
      ctx.fillRect(25, 18 + y, 4, 1);
      ctx.fillRect(35, 18 + y, 4, 1);
    } else {
      ctx.fillRect(26, 16 + y, 3, 4);
      ctx.fillRect(35, 16 + y, 3, 4);
    }
    ctx.fillStyle = '#be123c';
    ctx.fillRect(29, 22 + y, 6, 2);

    const dataUrl = canvas.toDataURL('image/png');
    const image = await loadImageFromSrc(dataUrl);
    results.push({
      id: nextFrameId(),
      name: pose.name,
      width: 64,
      height: 64,
      image,
      previewSrc: dataUrl,
    });
  }

  return results;
}

function drawSpritesheetToCanvas(
  canvas: HTMLCanvasElement,
  layout: SpriteLayoutResult,
  framesById: Map<string, LoadedSpriteFrame>,
  drawGrid: boolean,
): void {
  canvas.width = Math.max(1, layout.sheetWidth);
  canvas.height = Math.max(1, layout.sheetHeight);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (const placed of layout.frames) {
    const source = framesById.get(placed.id);
    if (!source) continue;

    ctx.save();
    ctx.beginPath();
    ctx.rect(placed.cellX, placed.cellY, layout.cellWidth, layout.cellHeight);
    ctx.clip();
    ctx.drawImage(source.image, placed.drawX, placed.drawY);
    ctx.restore();

    if (drawGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.85)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(
        placed.cellX + 0.5,
        placed.cellY + 0.5,
        Math.max(0, layout.cellWidth - 1),
        Math.max(0, layout.cellHeight - 1),
      );
      ctx.restore();
    }
  }
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function mountSpriteAssembler(): void {
  const mountEl = document.getElementById('sprite-app');
  if (!mountEl) return;

  const state: AssemblerState = {
    frames: [],
    key: 'karakter_idle',
    columns: 4,
    padding: 2,
    cellMode: 'auto',
    cellWidth: 64,
    cellHeight: 64,
    align: 'center',
    showGrid: true,
    fps: 8,
    zoom: 2,
    playing: true,
    currentFrameIndex: 0,
  };

  mountEl.innerHTML = `
    <div class="sa-shell">
      <header class="sa-header">
        <div class="sa-brand">
          <h1 class="sa-title">Alat Perakit Sprite — gbl-starter-a</h1>
          <p class="sa-subtitle">Susun frame PNG menjadi Spritesheet &amp; JSON Atlas Phaser 3 siap simpan di public/assets/sprites/</p>
        </div>
        <nav class="sa-nav">
          <a class="sa-btn" href="/">Kembali ke Gim Utama</a>
          <a class="sa-btn sa-btn--primary" href="/?qa=1">Buka Gim + QA Mode (?qa=1)</a>
        </nav>
      </header>

      <div id="sa-banner" class="sa-banner" hidden></div>

      <main class="sa-grid">
        <section class="sa-card">
          <div class="sa-card-head">
            <h2 class="sa-card-title">1. Input &amp; Daftar Frame</h2>
            <span id="sa-frame-count" class="sa-pill">0 frame</span>
          </div>

          <div id="sa-dropzone" class="sa-dropzone" role="button" tabindex="0">
            <p><strong>Tarik &amp; lepas file gambar ke sini</strong></p>
            <p class="sa-muted">atau klik untuk memilih PNG, WebP, SVG, atau GIF (bisa banyak file sekaligus)</p>
            <input id="sa-file-input" type="file" accept="image/png,image/webp,image/svg+xml,image/gif" multiple hidden />
          </div>

          <div class="sa-btn-row">
            <button id="sa-load-sample" type="button" class="sa-btn sa-btn--primary">Muat Frame Contoh (4 Frame)</button>
            <button id="sa-clear-all" type="button" class="sa-btn sa-btn--danger" disabled>Kosongkan</button>
          </div>

          <div id="sa-frame-list" class="sa-frame-list"></div>
        </section>

        <section class="sa-card">
          <div class="sa-card-head">
            <h2 class="sa-card-title">2. Pengaturan &amp; Export</h2>
          </div>

          <div class="sa-field-grid">
            <label class="sa-field sa-field--full">
              <span class="sa-label">Sprite Key (nama file output)</span>
              <input id="sa-key" class="sa-input" type="text" value="karakter_idle" placeholder="mis. karakter_jalan" />
            </label>

            <label class="sa-field">
              <span class="sa-label">Jumlah Kolom</span>
              <input id="sa-columns" class="sa-input" type="number" min="1" max="32" value="4" />
            </label>

            <label class="sa-field">
              <span class="sa-label">Padding (px)</span>
              <input id="sa-padding" class="sa-input" type="number" min="0" max="64" value="2" />
            </label>

            <label class="sa-field">
              <span class="sa-label">Mode Ukuran Sel</span>
              <select id="sa-cell-mode" class="sa-select">
                <option value="auto" selected>Otomatis (frame terbesar)</option>
                <option value="manual">Manual (W × H)</option>
              </select>
            </label>

            <label class="sa-field">
              <span class="sa-label">Perataan Frame</span>
              <select id="sa-align" class="sa-select">
                <option value="center" selected>Tengah</option>
                <option value="top-left">Kiri-Atas</option>
              </select>
            </label>

            <label class="sa-field">
              <span class="sa-label">Lebar Sel Manual (px)</span>
              <input id="sa-cell-w" class="sa-input" type="number" min="1" max="2048" value="64" disabled />
            </label>

            <label class="sa-field">
              <span class="sa-label">Tinggi Sel Manual (px)</span>
              <input id="sa-cell-h" class="sa-input" type="number" min="1" max="2048" value="64" disabled />
            </label>
          </div>

          <label class="sa-checkbox">
            <input id="sa-show-grid" type="checkbox" checked />
            <span>Tampilkan garis grid pada preview spritesheet</span>
          </label>

          <div id="sa-warnings" class="sa-warnings" hidden></div>

          <div class="sa-btn-row">
            <button id="sa-export-png" type="button" class="sa-btn sa-btn--primary" disabled>Unduh Spritesheet (.png)</button>
            <button id="sa-export-json" type="button" class="sa-btn" disabled>Unduh Atlas Phaser (.json)</button>
          </div>

          <div class="sa-card-head">
            <h3 class="sa-card-title">Snippet Integrasi (loader.ts &amp; JSON)</h3>
            <button id="sa-copy-snippet" type="button" class="sa-btn sa-btn--sm">Salin Snippet</button>
          </div>
          <pre id="sa-snippet" class="sa-code"></pre>
        </section>

        <section class="sa-card">
          <div class="sa-card-head">
            <h2 class="sa-card-title">3. Preview Animasi</h2>
            <span id="sa-anim-meta" class="sa-pill">Belum ada frame</span>
          </div>

          <div class="sa-stage">
            <canvas id="sa-anim-canvas" width="128" height="128"></canvas>
          </div>

          <div class="sa-anim-controls">
            <button id="sa-play-toggle" type="button" class="sa-btn sa-btn--sm" disabled>Jeda</button>
            <label class="sa-label">
              FPS: <strong id="sa-fps-val">8</strong>
              <input id="sa-fps" type="range" min="1" max="30" value="8" />
            </label>
            <label class="sa-label">
              Zoom:
              <select id="sa-zoom" class="sa-select" style="width:auto;display:inline-block;padding:3px 6px;">
                <option value="1">1x</option>
                <option value="2" selected>2x</option>
                <option value="3">3x</option>
                <option value="4">4x</option>
              </select>
            </label>
            <label class="sa-label" style="flex:1;min-width:120px;">
              Frame:
              <input id="sa-scrub" type="range" min="0" max="0" value="0" style="width:100%;" disabled />
            </label>
          </div>

          <div class="sa-card-head" style="margin-top:6px;">
            <h2 class="sa-card-title">Preview Spritesheet</h2>
            <span id="sa-sheet-meta" class="sa-pill">0 × 0 px</span>
          </div>

          <div class="sa-stage">
            <canvas id="sa-sheet-canvas" width="1" height="1"></canvas>
          </div>
        </section>
      </main>
    </div>
  `;

  const bannerEl = document.getElementById('sa-banner') as HTMLDivElement;
  const frameCountEl = document.getElementById('sa-frame-count') as HTMLSpanElement;
  const dropzoneEl = document.getElementById('sa-dropzone') as HTMLDivElement;
  const fileInputEl = document.getElementById('sa-file-input') as HTMLInputElement;
  const loadSampleBtn = document.getElementById('sa-load-sample') as HTMLButtonElement;
  const clearAllBtn = document.getElementById('sa-clear-all') as HTMLButtonElement;
  const frameListEl = document.getElementById('sa-frame-list') as HTMLDivElement;

  const keyInputEl = document.getElementById('sa-key') as HTMLInputElement;
  const columnsInputEl = document.getElementById('sa-columns') as HTMLInputElement;
  const paddingInputEl = document.getElementById('sa-padding') as HTMLInputElement;
  const cellModeEl = document.getElementById('sa-cell-mode') as HTMLSelectElement;
  const alignEl = document.getElementById('sa-align') as HTMLSelectElement;
  const cellWInputEl = document.getElementById('sa-cell-w') as HTMLInputElement;
  const cellHInputEl = document.getElementById('sa-cell-h') as HTMLInputElement;
  const showGridEl = document.getElementById('sa-show-grid') as HTMLInputElement;
  const warningsEl = document.getElementById('sa-warnings') as HTMLDivElement;
  const exportPngBtn = document.getElementById('sa-export-png') as HTMLButtonElement;
  const exportJsonBtn = document.getElementById('sa-export-json') as HTMLButtonElement;
  const copySnippetBtn = document.getElementById('sa-copy-snippet') as HTMLButtonElement;
  const snippetEl = document.getElementById('sa-snippet') as HTMLPreElement;

  const animMetaEl = document.getElementById('sa-anim-meta') as HTMLSpanElement;
  const animCanvas = document.getElementById('sa-anim-canvas') as HTMLCanvasElement;
  const playToggleBtn = document.getElementById('sa-play-toggle') as HTMLButtonElement;
  const fpsValEl = document.getElementById('sa-fps-val') as HTMLElement;
  const fpsInputEl = document.getElementById('sa-fps') as HTMLInputElement;
  const zoomSelectEl = document.getElementById('sa-zoom') as HTMLSelectElement;
  const scrubInputEl = document.getElementById('sa-scrub') as HTMLInputElement;
  const sheetMetaEl = document.getElementById('sa-sheet-meta') as HTMLSpanElement;
  const sheetCanvas = document.getElementById('sa-sheet-canvas') as HTMLCanvasElement;

  let currentLayout: SpriteLayoutResult = computeSpriteLayout([], {
    key: state.key,
    columns: state.columns,
    padding: state.padding,
    cellMode: state.cellMode,
    cellWidth: state.cellWidth,
    cellHeight: state.cellHeight,
    align: state.align,
  });

  function showBanner(message: string, isError = false): void {
    bannerEl.textContent = message;
    bannerEl.classList.toggle('sa-banner--error', isError);
    bannerEl.hidden = message.trim() === '';
  }

  function buildFramesMap(): Map<string, LoadedSpriteFrame> {
    const map = new Map<string, LoadedSpriteFrame>();
    for (const f of state.frames) {
      map.set(f.id, f);
    }
    return map;
  }

  function renderAnimationFrame(): void {
    const ctx = animCanvas.getContext('2d');
    if (!ctx) return;

    if (currentLayout.frames.length === 0) {
      animCanvas.width = 128;
      animCanvas.height = 128;
      ctx.clearRect(0, 0, 128, 128);
      animMetaEl.textContent = 'Belum ada frame';
      return;
    }

    if (state.currentFrameIndex >= currentLayout.frames.length) {
      state.currentFrameIndex = 0;
    }

    const placed = currentLayout.frames[state.currentFrameIndex];
    const source = buildFramesMap().get(placed.id);

    const w = Math.max(1, currentLayout.cellWidth);
    const h = Math.max(1, currentLayout.cellHeight);
    animCanvas.width = w * state.zoom;
    animCanvas.height = h * state.zoom;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, animCanvas.width, animCanvas.height);

    if (source) {
      const offsetX = placed.drawX - placed.cellX;
      const offsetY = placed.drawY - placed.cellY;
      ctx.save();
      ctx.scale(state.zoom, state.zoom);
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      ctx.drawImage(source.image, offsetX, offsetY);
      ctx.restore();
    }

    scrubInputEl.value = String(state.currentFrameIndex);
    animMetaEl.textContent = `Frame ${state.currentFrameIndex + 1}/${currentLayout.frames.length} • ${placed.name}`;
  }

  function renderFrameList(): void {
    frameListEl.replaceChildren();
    frameCountEl.textContent = `${state.frames.length} frame`;

    if (state.frames.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'sa-muted';
      empty.textContent =
        'Belum ada frame. Tarik gambar ke atas atau klik "Muat Frame Contoh (4 Frame)" untuk mencoba langsung.';
      frameListEl.append(empty);
      return;
    }

    state.frames.forEach((frame, index) => {
      const item = document.createElement('div');
      item.className = 'sa-frame-item';

      const thumb = document.createElement('img');
      thumb.className = 'sa-thumb';
      thumb.src = frame.previewSrc;
      thumb.alt = frame.name;

      const body = document.createElement('div');
      body.className = 'sa-frame-body';

      const top = document.createElement('div');
      top.className = 'sa-frame-top';

      const nameInput = document.createElement('input');
      nameInput.className = 'sa-input';
      nameInput.type = 'text';
      nameInput.value = frame.name;
      nameInput.setAttribute('aria-label', `Nama frame ${index + 1}`);
      nameInput.addEventListener('input', () => {
        frame.name = nameInput.value;
        recomputeAndRender(false);
      });

      top.append(nameInput);

      const actions = document.createElement('div');
      actions.className = 'sa-frame-actions';

      const dimSpan = document.createElement('span');
      dimSpan.className = 'sa-muted';
      dimSpan.textContent = `#${index + 1} • ${frame.width}×${frame.height} px`;

      const btns = document.createElement('div');
      btns.className = 'sa-btn-row';

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'sa-btn sa-btn--sm';
      upBtn.textContent = '↑';
      upBtn.title = 'Geser naik';
      upBtn.disabled = index === 0;
      upBtn.addEventListener('click', () => {
        if (index === 0) return;
        const [moved] = state.frames.splice(index, 1);
        state.frames.splice(index - 1, 0, moved);
        recomputeAndRender(true);
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'sa-btn sa-btn--sm';
      downBtn.textContent = '↓';
      downBtn.title = 'Geser turun';
      downBtn.disabled = index === state.frames.length - 1;
      downBtn.addEventListener('click', () => {
        if (index >= state.frames.length - 1) return;
        const [moved] = state.frames.splice(index, 1);
        state.frames.splice(index + 1, 0, moved);
        recomputeAndRender(true);
      });

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'sa-btn sa-btn--sm';
      dupBtn.textContent = 'Duplikat';
      dupBtn.addEventListener('click', () => {
        const clone: LoadedSpriteFrame = {
          ...frame,
          id: nextFrameId(),
          name: `${frame.name}_copy`,
        };
        state.frames.splice(index + 1, 0, clone);
        recomputeAndRender(true);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'sa-btn sa-btn--danger sa-btn--sm';
      delBtn.textContent = 'Hapus';
      delBtn.addEventListener('click', () => {
        state.frames.splice(index, 1);
        recomputeAndRender(true);
      });

      btns.append(upBtn, downBtn, dupBtn, delBtn);
      actions.append(dimSpan, btns);
      body.append(top, actions);
      item.append(thumb, body);
      frameListEl.append(item);
    });
  }

  function recomputeAndRender(rebuildList: boolean): void {
    currentLayout = computeSpriteLayout(
      state.frames.map((f) => ({
        id: f.id,
        name: f.name,
        width: f.width,
        height: f.height,
      })),
      {
        key: state.key,
        columns: state.columns,
        padding: state.padding,
        cellMode: state.cellMode,
        cellWidth: state.cellWidth,
        cellHeight: state.cellHeight,
        align: state.align,
      },
    );

    const hasFrames = state.frames.length > 0;
    clearAllBtn.disabled = !hasFrames;
    exportPngBtn.disabled = !hasFrames;
    exportJsonBtn.disabled = !hasFrames;
    playToggleBtn.disabled = !hasFrames;
    scrubInputEl.disabled = !hasFrames;
    scrubInputEl.max = String(Math.max(0, state.frames.length - 1));

    cellWInputEl.disabled = state.cellMode !== 'manual';
    cellHInputEl.disabled = state.cellMode !== 'manual';
    if (state.cellMode === 'auto' && hasFrames) {
      cellWInputEl.value = String(currentLayout.cellWidth);
      cellHInputEl.value = String(currentLayout.cellHeight);
    }

    if (currentLayout.warnings.length > 0) {
      warningsEl.hidden = false;
      warningsEl.replaceChildren();
      const title = document.createElement('strong');
      title.textContent = 'Peringatan Rakitan:';
      const ul = document.createElement('ul');
      for (const warn of currentLayout.warnings) {
        const li = document.createElement('li');
        li.textContent = warn;
        ul.append(li);
      }
      warningsEl.append(title, ul);
    } else {
      warningsEl.hidden = true;
    }

    const snippets = buildIntegrationSnippets(currentLayout, state.fps);
    snippetEl.textContent = snippets.combined;

    sheetMetaEl.textContent = hasFrames
      ? `${currentLayout.sheetWidth} × ${currentLayout.sheetHeight} px • ${currentLayout.columns}×${currentLayout.rows}`
      : '0 × 0 px';

    drawSpritesheetToCanvas(
      sheetCanvas,
      currentLayout,
      buildFramesMap(),
      state.showGrid,
    );

    if (rebuildList) {
      renderFrameList();
    }
    renderAnimationFrame();
  }

  async function handleFiles(files: FileList | File[]): Promise<void> {
    const fileArr = Array.from(files);
    if (fileArr.length === 0) return;

    const rejected: string[] = [];
    let added = 0;

    for (const file of fileArr) {
      if (!file.type.startsWith('image/')) {
        rejected.push(file.name);
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const image = await loadImageFromSrc(dataUrl);
        state.frames.push({
          id: nextFrameId(),
          name: file.name.replace(/\.[^.]+$/, ''),
          width: image.naturalWidth || image.width,
          height: image.naturalHeight || image.height,
          image,
          previewSrc: dataUrl,
        });
        added += 1;
      } catch {
        rejected.push(file.name);
      }
    }

    recomputeAndRender(true);

    if (rejected.length > 0) {
      showBanner(
        `Berhasil memuat ${added} frame. File ditolak (bukan gambar valid): ${rejected.join(', ')}.`,
        true,
      );
    } else if (added > 0) {
      showBanner(`Berhasil menambahkan ${added} frame gambar.`, false);
    }
  }

  dropzoneEl.addEventListener('click', () => fileInputEl.click());
  dropzoneEl.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      fileInputEl.click();
    }
  });
  dropzoneEl.addEventListener('dragover', (ev) => {
    ev.preventDefault();
    dropzoneEl.classList.add('sa-dropzone--over');
  });
  dropzoneEl.addEventListener('dragleave', () => {
    dropzoneEl.classList.remove('sa-dropzone--over');
  });
  dropzoneEl.addEventListener('drop', (ev) => {
    ev.preventDefault();
    dropzoneEl.classList.remove('sa-dropzone--over');
    if (ev.dataTransfer?.files) {
      void handleFiles(ev.dataTransfer.files);
    }
  });
  fileInputEl.addEventListener('change', () => {
    if (fileInputEl.files) {
      void handleFiles(fileInputEl.files);
      fileInputEl.value = '';
    }
  });

  loadSampleBtn.addEventListener('click', async () => {
    const samples = await createSampleFrames();
    state.frames.push(...samples);
    recomputeAndRender(true);
    showBanner(
      '4 frame karakter contoh dimuat. Silakan coba ubah FPS, kolom, atau unduh PNG + JSON Atlas.',
      false,
    );
  });

  clearAllBtn.addEventListener('click', () => {
    state.frames = [];
    state.currentFrameIndex = 0;
    recomputeAndRender(true);
    showBanner('Semua frame telah dikosongkan.', false);
  });

  keyInputEl.addEventListener('input', () => {
    state.key = keyInputEl.value;
    recomputeAndRender(false);
  });
  columnsInputEl.addEventListener('input', () => {
    state.columns = Number(columnsInputEl.value) || 1;
    recomputeAndRender(false);
  });
  paddingInputEl.addEventListener('input', () => {
    state.padding = Math.max(0, Number(paddingInputEl.value) || 0);
    recomputeAndRender(false);
  });
  cellModeEl.addEventListener('change', () => {
    state.cellMode = cellModeEl.value === 'manual' ? 'manual' : 'auto';
    if (state.cellMode === 'manual') {
      state.cellWidth = Number(cellWInputEl.value) || 64;
      state.cellHeight = Number(cellHInputEl.value) || 64;
    }
    recomputeAndRender(false);
  });
  alignEl.addEventListener('change', () => {
    state.align = alignEl.value === 'top-left' ? 'top-left' : 'center';
    recomputeAndRender(false);
  });
  cellWInputEl.addEventListener('input', () => {
    state.cellWidth = Number(cellWInputEl.value) || 1;
    recomputeAndRender(false);
  });
  cellHInputEl.addEventListener('input', () => {
    state.cellHeight = Number(cellHInputEl.value) || 1;
    recomputeAndRender(false);
  });
  showGridEl.addEventListener('change', () => {
    state.showGrid = showGridEl.checked;
    recomputeAndRender(false);
  });

  exportPngBtn.addEventListener('click', () => {
    if (currentLayout.frames.length === 0) return;
    const exportCanvas = document.createElement('canvas');
    drawSpritesheetToCanvas(exportCanvas, currentLayout, buildFramesMap(), false);
    exportCanvas.toBlob((blob) => {
      if (!blob) {
        showBanner('Gagal mengekspor PNG spritesheet.', true);
        return;
      }
      triggerDownload(blob, `${currentLayout.key}.png`);
      showBanner(`Spritesheet "${currentLayout.key}.png" berhasil diunduh.`, false);
    }, 'image/png');
  });

  exportJsonBtn.addEventListener('click', () => {
    if (currentLayout.frames.length === 0) return;
    const atlas = buildPhaserAtlasJson(currentLayout);
    const blob = new Blob([JSON.stringify(atlas, null, 2)], {
      type: 'application/json',
    });
    triggerDownload(blob, `${currentLayout.key}.json`);
    showBanner(`Atlas Phaser "${currentLayout.key}.json" berhasil diunduh.`, false);
  });

  copySnippetBtn.addEventListener('click', async () => {
    const text = snippetEl.textContent ?? '';
    try {
      await navigator.clipboard.writeText(text);
      showBanner('Snippet integrasi berhasil disalin ke clipboard.', false);
    } catch {
      showBanner('Clipboard diblokir browser; silakan salin manual dari kotak snippet.', true);
    }
  });

  playToggleBtn.addEventListener('click', () => {
    state.playing = !state.playing;
    playToggleBtn.textContent = state.playing ? 'Jeda' : 'Putar';
  });

  fpsInputEl.addEventListener('input', () => {
    state.fps = Math.max(1, Number(fpsInputEl.value) || 8);
    fpsValEl.textContent = String(state.fps);
    recomputeAndRender(false);
  });

  zoomSelectEl.addEventListener('change', () => {
    state.zoom = Math.max(1, Number(zoomSelectEl.value) || 2);
    renderAnimationFrame();
  });

  scrubInputEl.addEventListener('input', () => {
    state.currentFrameIndex = Number(scrubInputEl.value) || 0;
    state.playing = false;
    playToggleBtn.textContent = 'Putar';
    renderAnimationFrame();
  });

  // Loop animasi preview berbasis requestAnimationFrame
  let lastTick = performance.now();
  function tick(now: number): void {
    const intervalMs = 1000 / Math.max(1, state.fps);
    if (
      state.playing &&
      currentLayout.frames.length > 1 &&
      now - lastTick >= intervalMs
    ) {
      lastTick = now;
      state.currentFrameIndex =
        (state.currentFrameIndex + 1) % currentLayout.frames.length;
      renderAnimationFrame();
    }
    window.requestAnimationFrame(tick);
  }
  window.requestAnimationFrame(tick);

  recomputeAndRender(true);
}

mountSpriteAssembler();
