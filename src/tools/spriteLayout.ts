export interface SpriteFrameMeta {
  id: string;
  name: string;
  width: number;
  height: number;
}

export type SpriteCellMode = 'auto' | 'manual';
export type SpriteAlignMode = 'center' | 'top-left';

export interface SpriteLayoutOptions {
  key: string;
  columns: number;
  padding: number;
  cellMode: SpriteCellMode;
  cellWidth: number;
  cellHeight: number;
  align: SpriteAlignMode;
}

export interface PlacedSpriteFrame {
  id: string;
  name: string;
  index: number;
  col: number;
  row: number;
  cellX: number;
  cellY: number;
  drawX: number;
  drawY: number;
  width: number;
  height: number;
}

export interface SpriteLayoutResult {
  key: string;
  cellWidth: number;
  cellHeight: number;
  columns: number;
  rows: number;
  padding: number;
  sheetWidth: number;
  sheetHeight: number;
  frames: PlacedSpriteFrame[];
  warnings: string[];
}

export interface PhaserAtlasFrameEntry {
  frame: { x: number; y: number; w: number; h: number };
  rotated: boolean;
  trimmed: boolean;
  spriteSourceSize: { x: number; y: number; w: number; h: number };
  sourceSize: { w: number; h: number };
}

export interface PhaserAtlasJson {
  frames: Record<string, PhaserAtlasFrameEntry>;
  meta: {
    app: string;
    version: string;
    image: string;
    format: string;
    size: { w: number; h: number };
    scale: string;
  };
}

export interface SpriteIntegrationSnippets {
  loaderCode: string;
  animationCode: string;
  jsonAssetSnippet: string;
  combined: string;
}

function toSafeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Membersihkan key sprite agar aman untuk nama file PNG/JSON & key Phaser.
 */
export function sanitizeSpriteKey(raw: string): string {
  const cleaned = toSafeSlug(raw);
  return cleaned === '' ? 'sprite_baru' : cleaned;
}

/**
 * Membersihkan dan memastikan seluruh nama frame unik (menambah akhiran _2, _3, dst. jika ganda).
 */
export function deduplicateFrameNames(names: string[]): string[] {
  const used = new Set<string>();
  const result: string[] = [];

  for (let i = 0; i < names.length; i++) {
    const withoutExt = names[i].replace(/\.(png|webp|svg|gif|jpe?g)$/i, '');
    const base = toSafeSlug(withoutExt) || `frame_${i + 1}`;
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${base}_${suffix}`;
      suffix++;
    }
    used.add(candidate);
    result.push(candidate);
  }

  return result;
}

function toPositiveInt(value: number, fallback: number): number {
  if (!Number.isFinite(value) || value < 1) {
    return fallback;
  }
  return Math.floor(value);
}

function toNonNegativeInt(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

/**
 * Menghitung tata letak grid spritesheet (ukuran kanvas, koordinat sel, posisi gambar tiap frame, dan peringatan).
 */
export function computeSpriteLayout(
  frames: SpriteFrameMeta[],
  options: SpriteLayoutOptions,
): SpriteLayoutResult {
  const key = sanitizeSpriteKey(options.key);
  const padding = toNonNegativeInt(options.padding);

  if (frames.length === 0) {
    return {
      key,
      cellWidth: 0,
      cellHeight: 0,
      columns: 0,
      rows: 0,
      padding,
      sheetWidth: 0,
      sheetHeight: 0,
      frames: [],
      warnings: [],
    };
  }

  const warnings: string[] = [];
  const safeNames = deduplicateFrameNames(frames.map((f) => f.name));

  let maxW = 1;
  let maxH = 1;
  const firstW = toPositiveInt(frames[0].width, 1);
  const firstH = toPositiveInt(frames[0].height, 1);
  let hasDifferentSizes = false;

  for (const frame of frames) {
    const w = toPositiveInt(frame.width, 1);
    const h = toPositiveInt(frame.height, 1);
    if (w > maxW) maxW = w;
    if (h > maxH) maxH = h;
    if (w !== firstW || h !== firstH) {
      hasDifferentSizes = true;
    }
  }

  if (hasDifferentSizes) {
    warnings.push(
      `Ukuran antar-frame tidak seragam (maksimum ${maxW}×${maxH} px). Semua frame disusun pada sel berukuran sama.`,
    );
  }

  const cellWidth =
    options.cellMode === 'manual'
      ? toPositiveInt(options.cellWidth, maxW)
      : maxW;
  const cellHeight =
    options.cellMode === 'manual'
      ? toPositiveInt(options.cellHeight, maxH)
      : maxH;

  const requestedCols = toPositiveInt(options.columns, 1);
  const columns = Math.min(requestedCols, frames.length);
  const rows = Math.ceil(frames.length / columns);

  const sheetWidth = columns * cellWidth + Math.max(0, columns - 1) * padding;
  const sheetHeight = rows * cellHeight + Math.max(0, rows - 1) * padding;

  const placed: PlacedSpriteFrame[] = [];
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const w = toPositiveInt(frame.width, 1);
    const h = toPositiveInt(frame.height, 1);
    const col = i % columns;
    const row = Math.floor(i / columns);
    const cellX = col * (cellWidth + padding);
    const cellY = row * (cellHeight + padding);

    if (options.cellMode === 'manual' && (w > cellWidth || h > cellHeight)) {
      warnings.push(
        `Frame "${safeNames[i]}" (${w}×${h} px) melebihi ukuran sel manual (${cellWidth}×${cellHeight} px) dan akan terpotong di batas sel.`,
      );
    }

    const offsetX =
      options.align === 'center' ? Math.floor((cellWidth - w) / 2) : 0;
    const offsetY =
      options.align === 'center' ? Math.floor((cellHeight - h) / 2) : 0;

    placed.push({
      id: frame.id,
      name: safeNames[i],
      index: i,
      col,
      row,
      cellX,
      cellY,
      drawX: cellX + offsetX,
      drawY: cellY + offsetY,
      width: w,
      height: h,
    });
  }

  return {
    key,
    cellWidth,
    cellHeight,
    columns,
    rows,
    padding,
    sheetWidth,
    sheetHeight,
    frames: placed,
    warnings,
  };
}

/**
 * Menghasilkan objek Phaser 3 JSON Hash Atlas siap ekspor untuk scene.load.atlas().
 */
export function buildPhaserAtlasJson(
  layout: SpriteLayoutResult,
): PhaserAtlasJson {
  const framesMap: Record<string, PhaserAtlasFrameEntry> = {};

  for (const item of layout.frames) {
    framesMap[item.name] = {
      frame: {
        x: item.cellX,
        y: item.cellY,
        w: layout.cellWidth,
        h: layout.cellHeight,
      },
      rotated: false,
      trimmed: false,
      spriteSourceSize: {
        x: 0,
        y: 0,
        w: layout.cellWidth,
        h: layout.cellHeight,
      },
      sourceSize: {
        w: layout.cellWidth,
        h: layout.cellHeight,
      },
    };
  }

  return {
    frames: framesMap,
    meta: {
      app: 'gbl-starter-a-sprite-tool',
      version: '1.0',
      image: `${layout.key}.png`,
      format: 'RGBA8888',
      size: {
        w: layout.sheetWidth,
        h: layout.sheetHeight,
      },
      scale: '1',
    },
  };
}

/**
 * Menghasilkan snippet kode siap tempel untuk loader.ts, animasi Phaser 3, dan referensi aset JSON Track A.
 */
export function buildIntegrationSnippets(
  layout: SpriteLayoutResult,
  fps: number,
): SpriteIntegrationSnippets {
  const safeFps = toPositiveInt(fps, 8);
  const key = layout.key;
  const frameList = layout.frames
    .map((f) => `    { key: '${key}', frame: '${f.name}' },`)
    .join('\n');

  const loaderCode = [
    `// Simpan hasil export ke public/assets/sprites/${key}.png dan ${key}.json`,
    `scene.load.atlas('${key}', '/assets/sprites/${key}.png', '/assets/sprites/${key}.json');`,
  ].join('\n');

  const animationCode = [
    `scene.anims.create({`,
    `  key: '${key}_anim',`,
    `  frames: [`,
    frameList || `    // Tambahkan minimal 1 frame terlebih dahulu`,
    `  ],`,
    `  frameRate: ${safeFps},`,
    `  repeat: -1,`,
    `});`,
  ].join('\n');

  const jsonAssetSnippet = [
    `// Contoh referensi aset di src/data/bab1.json atau game.json (lolos npm run validate):`,
    `"aset": {`,
    `  "sprite": "sprites/${key}.png"`,
    `}`,
  ].join('\n');

  const combined = [loaderCode, '', animationCode, '', jsonAssetSnippet].join(
    '\n',
  );

  return {
    loaderCode,
    animationCode,
    jsonAssetSnippet,
    combined,
  };
}
