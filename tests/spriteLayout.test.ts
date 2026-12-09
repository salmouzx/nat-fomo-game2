import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIntegrationSnippets,
  buildPhaserAtlasJson,
  computeSpriteLayout,
  deduplicateFrameNames,
  sanitizeSpriteKey,
  type SpriteFrameMeta,
  type SpriteLayoutOptions,
} from '../src/tools/spriteLayout.ts';

function defaultOptions(
  overrides: Partial<SpriteLayoutOptions> = {},
): SpriteLayoutOptions {
  return {
    key: 'karakter_jalan',
    columns: 4,
    padding: 0,
    cellMode: 'auto',
    cellWidth: 64,
    cellHeight: 64,
    align: 'center',
    ...overrides,
  };
}

test('mensanitasi key sprite dengan spasi, simbol, huruf besar, atau kosong', () => {
  assert.equal(sanitizeSpriteKey('Karakter Idle 01!'), 'karakter_idle_01');
  assert.equal(sanitizeSpriteKey('  ---Hero   Walk---  '), 'hero_walk');
  assert.equal(sanitizeSpriteKey(''), 'sprite_baru');
  assert.equal(sanitizeSpriteKey('!!!'), 'sprite_baru');
});

test('mendeduplikasi nama frame ganda dan nama kosong menjadi unik', () => {
  assert.deepEqual(deduplicateFrameNames(['idle', 'idle', '', 'idle']), [
    'idle',
    'idle_2',
    'frame_3',
    'idle_3',
  ]);
  assert.deepEqual(deduplicateFrameNames(['Walk 1.png', 'walk 1.png']), [
    'walk_1',
    'walk_1_2',
  ]);
});

test('menangani daftar frame kosong secara aman tanpa NaN', () => {
  const layout = computeSpriteLayout([], defaultOptions({ columns: 0, padding: -5 }));
  assert.equal(layout.sheetWidth, 0);
  assert.equal(layout.sheetHeight, 0);
  assert.equal(layout.columns, 0);
  assert.equal(layout.rows, 0);
  assert.equal(layout.frames.length, 0);
  assert.equal(Number.isNaN(layout.sheetWidth), false);
});

test('menghitung grid spritesheet mode auto dengan padding, multi-baris, dan alignment', () => {
  const frames: SpriteFrameMeta[] = [
    { id: '1', name: 'walk_1', width: 32, height: 48 },
    { id: '2', name: 'walk_2', width: 32, height: 48 },
    { id: '3', name: 'walk_3', width: 32, height: 48 },
    { id: '4', name: 'walk_4', width: 24, height: 40 },
  ];

  const centered = computeSpriteLayout(
    frames,
    defaultOptions({ columns: 2, padding: 4, align: 'center' }),
  );
  assert.equal(centered.columns, 2);
  assert.equal(centered.rows, 2);
  assert.equal(centered.cellWidth, 32);
  assert.equal(centered.cellHeight, 48);
  assert.equal(centered.sheetWidth, 32 * 2 + 4);
  assert.equal(centered.sheetHeight, 48 * 2 + 4);

  // Frame 4 (24x40) di sel (col=1, row=1 -> cellX=36, cellY=52) harus tepat di tengah
  const f4 = centered.frames[3];
  assert.equal(f4.cellX, 36);
  assert.equal(f4.cellY, 52);
  assert.equal(f4.drawX, 36 + 4);
  assert.equal(f4.drawY, 52 + 4);

  const topLeft = computeSpriteLayout(
    frames,
    defaultOptions({ columns: 2, padding: 4, align: 'top-left' }),
  );
  assert.equal(topLeft.frames[3].drawX, 36);
  assert.equal(topLeft.frames[3].drawY, 52);
});

test('melaporkan peringatan untuk ukuran frame tidak seragam dan overflow sel manual', () => {
  const frames: SpriteFrameMeta[] = [
    { id: '1', name: 'a', width: 64, height: 64 },
    { id: '2', name: 'b', width: 80, height: 48 },
  ];

  const layout = computeSpriteLayout(
    frames,
    defaultOptions({
      cellMode: 'manual',
      cellWidth: 64,
      cellHeight: 64,
      columns: 2,
    }),
  );

  assert.ok(layout.warnings.length >= 2);
  assert.ok(layout.warnings.some((w) => w.toLowerCase().includes('tidak seragam')));
  assert.ok(layout.warnings.some((w) => w.toLowerCase().includes('melebihi')));
  assert.equal(layout.sheetWidth, 128);
  assert.equal(layout.sheetHeight, 64);
});

test('membentuk Phaser 3 JSON Hash Atlas dan snippet integrasi Track A', () => {
  const frames: SpriteFrameMeta[] = [
    { id: '1', name: 'idle_1', width: 48, height: 48 },
    { id: '2', name: 'idle_2', width: 48, height: 48 },
  ];
  const layout = computeSpriteLayout(
    frames,
    defaultOptions({ key: 'Siswa Idle', columns: 2, padding: 2 }),
  );

  const atlas = buildPhaserAtlasJson(layout);
  assert.equal(atlas.meta.image, 'siswa_idle.png');
  assert.deepEqual(atlas.meta.size, { w: 98, h: 48 });
  assert.deepEqual(atlas.frames['idle_1'].frame, { x: 0, y: 0, w: 48, h: 48 });
  assert.deepEqual(atlas.frames['idle_2'].frame, { x: 50, y: 0, w: 48, h: 48 });

  const snippets = buildIntegrationSnippets(layout, 8);
  assert.ok(snippets.loaderCode.includes("scene.load.atlas('siswa_idle'"));
  assert.ok(snippets.loaderCode.includes('/assets/sprites/siswa_idle.png'));
  assert.ok(snippets.loaderCode.includes('/assets/sprites/siswa_idle.json'));
  assert.ok(snippets.animationCode.includes("key: 'siswa_idle_anim'"));
  assert.ok(snippets.animationCode.includes('frameRate: 8'));
  assert.ok(snippets.jsonAssetSnippet.includes('sprites/siswa_idle.png'));
});
