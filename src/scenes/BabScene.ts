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
  hasSyaratCondition,
} from '../systems/ui.ts';
import type {
  BabData,
  GameData,
  ObjekBab,
  PilihanKeputusan,
} from '../types/index.ts';

interface BabSceneInitData {
  targetId?: string;
  fromQa?: boolean;
  data?: BabData;
}

const CHAR_COLORS: Record<string, { bg: string; label: string }> = {
  Naomi: { bg: '#fb923c', label: 'N' },
  Mika: { bg: '#f472b6', label: 'M' },
  Kenji: { bg: '#60a5fa', label: 'K' },
  Sachi: { bg: '#fbbf24', label: 'S' },
};

const WORLD_W = 1280;
const WORLD_H = 720;

export class BabScene extends Phaser.Scene {
  private bab!: BabData;
  private gameData!: GameData;
  private inspected = new Set<string>();
  private modalOpen = false;
  private naomi!: Phaser.GameObjects.Container;
  private naomiVisual!: Phaser.GameObjects.Container;
  private naomiLegL!: Phaser.GameObjects.Rectangle;
  private naomiLegR!: Phaser.GameObjects.Rectangle;
  private walkTarget: Phaser.Math.Vector2 | null = null;
  private walkPhase = 0;
  private keys!: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
  };
  private touchDir = { x: 0, y: 0 };
  private objectMarkers = new Map<
    string,
    { ring?: Phaser.GameObjects.Arc; check?: Phaser.GameObjects.Text }
  >();
  private lastDelta: Record<string, number> = {};
  private stage!: HTMLDivElement;
  private decisionReadyBtn: HTMLButtonElement | null = null;

  constructor() {
    super('BabScene');
  }

  init(initData?: BabSceneInitData): void {
    const bab1 = this.cache.json.get('bab1') as BabData;
    this.bab = initData?.data ?? bab1;
    this.gameData = this.cache.json.get('game') as GameData;
    this.inspected = new Set<string>();
    this.modalOpen = false;
    this.walkTarget = null;
    this.touchDir = { x: 0, y: 0 };
    this.lastDelta = {};
    this.objectMarkers.clear();
    this.decisionReadyBtn = null;
  }

  create(): void {
    const state = getGameState();
    state?.setPosisi({ tipe: 'bab', id: this.bab.id }, 'bab_start');
    persistCurrentState();

    audioManager.playBgm(
      this,
      this.bab.tema === 'kamar'
        ? 'g2_bgm_rumah'
        : this.bab.tema === 'publik'
          ? 'g2_bgm_ruang_publik'
          : 'g2_bgm_sekolah',
    );

    this.cameras.main.setBackgroundColor('#1a1033');
    this.drawRoomPlaceholder();
    this.drawInteractiveObjects();
    this.createNaomiSprite();
    this.setupKeyboard();
    this.renderChrome();
  }

  update(_time: number, delta: number): void {
    if (!this.naomi || this.modalOpen) {
      return;
    }

    const dt = delta / 1000;
    let dx = this.touchDir.x;
    let dy = this.touchDir.y;

    if (this.keys.left.isDown || this.keys.a.isDown) dx -= 1;
    if (this.keys.right.isDown || this.keys.d.isDown) dx += 1;
    if (this.keys.up.isDown || this.keys.w.isDown) dy -= 1;
    if (this.keys.down.isDown || this.keys.s.isDown) dy += 1;

    if (dx !== 0 || dy !== 0) {
      this.walkTarget = null;
    } else if (this.walkTarget) {
      const diffX = this.walkTarget.x - this.naomi.x;
      const diffY = this.walkTarget.y - this.naomi.y;
      const dist = Math.hypot(diffX, diffY);
      if (dist > 8) {
        dx = diffX / dist;
        dy = diffY / dist;
      } else {
        this.walkTarget = null;
      }
    }

    const speed = 260;
    const len = Math.hypot(dx, dy);
    if (len > 0.01) {
      const vx = (dx / len) * speed;
      const vy = (dy / len) * speed;
      this.naomi.x = Phaser.Math.Clamp(this.naomi.x + vx * dt, 100, WORLD_W - 100);
      this.naomi.y = Phaser.Math.Clamp(this.naomi.y + vy * dt, 260, WORLD_H - 110);

      if (Math.abs(vx) > 2) {
        this.naomiVisual.scaleX = vx < 0 ? -1 : 1;
      }

      this.walkPhase += dt * 13;
      const swing = Math.sin(this.walkPhase) * 6;
      this.naomiLegL.y = 26 + swing * 0.4;
      this.naomiLegR.y = 26 - swing * 0.4;
      this.naomiVisual.y = -Math.abs(Math.cos(this.walkPhase)) * 4;
    } else {
      this.naomiLegL.y = 26;
      this.naomiLegR.y = 26;
      this.naomiVisual.y = 0;
    }
  }

  private drawRoomPlaceholder(): void {
    const g = this.add.graphics();
    const tema = this.bab.tema ?? 'kamar';

    const themes = {
      kamar: { wall: 0x3b2458, floor: 0x6b4738, accent: 0xf59e0b, trim: 0x2a183f },
      kelas: { wall: 0x453a5a, floor: 0x8b6b4a, accent: 0x60a5fa, trim: 0x2f2542 },
      publik: { wall: 0x334155, floor: 0x64748b, accent: 0xf472b6, trim: 0x1e293b },
      ulangan: { wall: 0x3e3554, floor: 0x7b5f42, accent: 0xfbbf24, trim: 0x29213a },
    };
    const pal = themes[tema];

    // Dinding belakang
    g.fillStyle(pal.wall, 1);
    g.fillRect(0, 0, WORLD_W, 250);

    // Lantai area berjalan
    g.fillStyle(pal.floor, 1);
    g.fillRect(0, 250, WORLD_W, WORLD_H - 250);

    // Garis papan/keramik lantai halus agar terasa ruang 2D
    g.lineStyle(1, 0xffffff, 0.08);
    for (let y = 290; y < WORLD_H; y += 52) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(WORLD_W, y);
      g.strokePath();
    }
    for (let x = 0; x <= WORLD_W; x += 108) {
      g.beginPath();
      g.moveTo(x, 250);
      g.lineTo(x, WORLD_H);
      g.strokePath();
    }

    // Lis dinding & floor border
    g.fillStyle(pal.trim, 1);
    g.fillRect(0, 240, WORLD_W, 14);

    // Elemen latar dekoratif sesuai tema (bebas karakter duplikat!)
    if (tema === 'kamar') {
      // Jendela malam
      g.fillStyle(0x1e293b, 1);
      g.fillRoundedRect(460, 72, 165, 130, 12);
      g.lineStyle(6, 0x92644a, 1);
      g.strokeRoundedRect(460, 72, 165, 130, 12);
      // Karpet kamar
      g.fillStyle(0x9b5de5, 0.25);
      g.fillRoundedRect(480, 415, 320, 140, 22);
    } else if (tema === 'kelas' || tema === 'ulangan') {
      // Papan tulis
      g.fillStyle(0x1e3a2f, 1);
      g.fillRoundedRect(380, 82, 390, 128, 10);
      g.lineStyle(6, 0xa16207, 1);
      g.strokeRoundedRect(380, 82, 390, 128, 10);
      // Jendela kiri
      g.fillStyle(0xbae6fd, 0.35);
      g.fillRoundedRect(90, 90, 180, 118, 10);
      g.lineStyle(5, 0xe2e8f0, 0.6);
      g.strokeRoundedRect(90, 90, 180, 118, 10);
    } else {
      // Kanopi toko
      const canopyColors = [0xf472b6, 0x34d399, 0xfbbf24];
      canopyColors.forEach((c, idx) => {
        g.fillStyle(c, 0.35);
        g.fillRoundedRect(90 + idx * 390, 96, 310, 110, 18);
      });
    }

    // Label subtle latar placeholder (memudahkan GD Mochi mengganti aset Final)
    this.add
      .text(
        WORLD_W / 2,
        112,
        `[Latar Placeholder: g2_bg_${tema === 'publik' ? 'ruang_publik' : tema === 'ulangan' ? 'kelas_ulangan' : tema}.webp]`,
        {
          fontFamily: 'Montserrat, sans-serif',
          fontSize: '13px',
          color: '#ffffff',
        },
      )
      .setOrigin(0.5)
      .setAlpha(0.28);

    // Klik lantai untuk menggerakkan Naomi ke posisi itu
    const walkZone = this.add
      .rectangle(WORLD_W / 2, 470, WORLD_W, 440, 0x000000, 0)
      .setInteractive();
    walkZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.modalOpen) return;
      this.walkTarget = new Phaser.Math.Vector2(
        Phaser.Math.Clamp(pointer.x, 100, WORLD_W - 100),
        Phaser.Math.Clamp(pointer.y, 260, WORLD_H - 110),
      );
    });
  }

  private drawInteractiveObjects(): void {
    for (const obj of this.bab.objek) {
      const px = obj.posisi?.x ?? WORLD_W / 2;
      const py = obj.posisi?.y ?? 420;
      const isChar = obj.nama === 'Kenji' || obj.nama === 'Sachi';
      const boxW = isChar ? 96 : 126;
      const boxH = isChar ? 112 : 76;

      const container = this.add.container(px, py);

      // Pulse ring untuk objek wajib
      let ring: Phaser.GameObjects.Arc | undefined;
      if (obj.wajib) {
        ring = this.add.circle(0, 0, isChar ? 64 : 68, 0xfcd34d, 0.22);
        ring.setStrokeStyle(3, 0xfcd34d, 0.9);
        container.add(ring);
        this.tweens.add({
          targets: ring,
          scale: { from: 0.94, to: 1.1 },
          alpha: { from: 0.85, to: 0.28 },
          duration: 1050,
          yoyo: true,
          repeat: -1,
        });
      }

      const bodyColor = isChar
        ? CHAR_COLORS[obj.nama]
          ? Number.parseInt(CHAR_COLORS[obj.nama].bg.replace('#', ''), 16)
          : 0x60a5fa
        : 0x2f1c52;
      const card = this.add
        .rectangle(0, 0, boxW, boxH, bodyColor, isChar ? 0.92 : 0.88)
        .setStrokeStyle(3, obj.wajib ? 0xfcd34d : 0xffffff, 0.85);

      const label = this.add
        .text(0, isChar ? 0 : -4, isChar ? CHAR_COLORS[obj.nama]?.label ?? obj.nama[0] : obj.nama, {
          fontFamily: 'Montserrat, sans-serif',
          fontSize: isChar ? '34px' : '15px',
          fontStyle: 'bold',
          color: isChar ? '#1f1437' : '#ffffff',
          align: 'center',
          wordWrap: { width: boxW - 14 },
        })
        .setOrigin(0.5);

      const subPill = this.add
        .text(0, boxH / 2 + 16, obj.wajib ? `★ ${obj.nama}` : obj.nama, {
          fontFamily: 'Montserrat, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: obj.wajib ? '#fcd34d' : '#f1f5f9',
          backgroundColor: 'rgba(20, 10, 43, 0.86)',
          padding: { x: 10, y: 4 },
        })
        .setOrigin(0.5);

      const check = this.add
        .text(boxW / 2 - 6, -boxH / 2 + 6, '✓', {
          fontFamily: 'Montserrat, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#34d399',
          backgroundColor: '#0f172a',
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5)
        .setVisible(false);

      container.add([card, label, subPill, check]);
      container.setSize(boxW, boxH);
      container.setInteractive({ useHandCursor: true });

      container.on('pointerover', () => {
        if (!this.modalOpen) container.setScale(1.06);
      });
      container.on('pointerout', () => container.setScale(1));
      container.on('pointerdown', () => {
        if (this.modalOpen) return;
        this.walkTarget = new Phaser.Math.Vector2(
          Phaser.Math.Clamp(px, 100, WORLD_W - 100),
          Phaser.Math.Clamp(py + 65, 260, WORLD_H - 110),
        );
        this.inspectObject(obj);
      });

      this.objectMarkers.set(obj.id, { ring, check });
    }
  }

  private createNaomiSprite(): void {
    const startX = this.bab.posisiAwalNaomi?.x ?? 640;
    const startY = this.bab.posisiAwalNaomi?.y ?? 470;

    this.naomi = this.add.container(startX, startY);
    this.naomi.setDepth(10);

    const shadow = this.add.ellipse(0, 34, 46, 16, 0x000000, 0.36);

    this.naomiVisual = this.add.container(0, 0);

    // Kaki (animasi jalan)
    this.naomiLegL = this.add.rectangle(-9, 26, 11, 18, 0x334155);
    this.naomiLegR = this.add.rectangle(9, 26, 11, 18, 0x334155);

    // Badan (hoodie oranye ciri khas Naomi)
    const torso = this.add
      .rectangle(0, 4, 34, 34, 0xf97316)
      .setStrokeStyle(2.5, 0x2b1652);
    const scarf = this.add.rectangle(0, -10, 22, 6, 0xffffff);

    // Kepala + rambut bob cokelat + jepit kuning
    const head = this.add
      .circle(0, -24, 19, 0xfde2c5)
      .setStrokeStyle(2.5, 0x2b1652);
    const hair = this.add
      .arc(0, -28, 21, 180, 360, false, 0x5c3a21)
      .setStrokeStyle(2.5, 0x2b1652);
    const clip = this.add.rectangle(10, -33, 10, 4, 0xfcd34d);
    const eyeR = this.add.circle(7, -23, 2.8, 0x1e1b4b);
    const smile = this.add.circle(9, -17, 1.8, 0xbe123c, 0.7);

    const tag = this.add
      .text(0, 48, 'Naomi', {
        fontFamily: 'Montserrat, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: 'rgba(20, 10, 43, 0.85)',
        padding: { x: 8, y: 2 },
      })
      .setOrigin(0.5);

    this.naomiVisual.add([
      this.naomiLegL,
      this.naomiLegR,
      torso,
      scarf,
      head,
      hair,
      clip,
      eyeR,
      smile,
    ]);
    this.naomi.add([shadow, this.naomiVisual, tag]);
  }

  private setupKeyboard(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    this.keys = {
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };
  }

  private renderChrome(): void {
    this.stage = clearUiStage();
    this.stage.appendChild(
      createChapterBadge(
        this.bab.waktu ?? `BAB ${this.bab.nomor ?? 1}`,
        this.bab.lokasi ?? this.bab.judul ?? '',
      ),
    );
    this.stage.appendChild(createHudBar(this.gameData, this.lastDelta));

    // Petunjuk eksplorasi + status objek wajib
    const bar = document.createElement('div');
    bar.className = 'nf-explore-bar';
    const guide = document.createElement('span');
    guide.textContent = 'Periksa wajib:';
    bar.appendChild(guide);

    const requiredObjs = this.bab.objek.filter((o) => o.wajib);
    for (const req of requiredObjs) {
      const done = this.inspected.has(req.id);
      const pill = document.createElement('span');
      pill.className = `nf-req-pill${done ? ' done' : ''}`;
      pill.textContent = `${done ? '✓' : '★'} ${req.nama}`;
      bar.appendChild(pill);
    }

    const allRequiredDone = requiredObjs.every((o) => this.inspected.has(o.id));
    if (allRequiredDone) {
      const btn = document.createElement('button');
      btn.className = 'nf-btn nf-btn-primary nf-btn-sm';
      btn.textContent = 'Buat Keputusan →';
      btn.addEventListener('click', () => {
        audioManager.playSfx(this, 'g2_sfx_klik', 'click');
        this.openDecisionModal();
      });
      bar.appendChild(btn);
      this.decisionReadyBtn = btn;
    }

    this.stage.appendChild(bar);

    // D-pad layar sentuh untuk HP Android
    const dpad = document.createElement('div');
    dpad.className = 'nf-dpad';
    const layout: Array<{ label: string; dx: number; dy: number } | null> = [
      null, { label: '▲', dx: 0, dy: -1 }, null,
      { label: '◀', dx: -1, dy: 0 }, null, { label: '▶', dx: 1, dy: 0 },
      null, { label: '▼', dx: 0, dy: 1 }, null,
    ];
    for (const cell of layout) {
      if (!cell) {
        dpad.appendChild(document.createElement('div'));
        continue;
      }
      const b = document.createElement('button');
      b.textContent = cell.label;
      b.setAttribute('aria-label', `Gerak ${cell.label}`);
      const startMove = (e: Event) => {
        e.preventDefault();
        this.touchDir = { x: cell.dx, y: cell.dy };
      };
      const stopMove = () => {
        this.touchDir = { x: 0, y: 0 };
      };
      b.addEventListener('pointerdown', startMove);
      b.addEventListener('pointerup', stopMove);
      b.addEventListener('pointerleave', stopMove);
      b.addEventListener('pointercancel', stopMove);
      dpad.appendChild(b);
    }
    this.stage.appendChild(dpad);

    const backBtn = document.createElement('button');
    backBtn.className = 'nf-btn nf-btn-outline nf-btn-sm nf-back-menu-btn';
    backBtn.textContent = 'Menu';
    backBtn.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      goToTarget(this, 'menu');
    });
    this.stage.appendChild(backBtn);

    const qaBadge = createQaIdBadge(this.bab.id);
    if (qaBadge) this.stage.appendChild(qaBadge);
  }

  private inspectObject(obj: ObjekBab): void {
    this.modalOpen = true;
    this.touchDir = { x: 0, y: 0 };
    audioManager.playSfx(this, 'g2_sfx_notif', 'notif');

    const alreadySeen = this.inspected.has(obj.id);
    this.inspected.add(obj.id);

    const marker = this.objectMarkers.get(obj.id);
    if (marker?.check) marker.check.setVisible(true);
    if (marker?.ring) marker.ring.setVisible(false);

    const state = getGameState();
    let delta: Record<string, number> = {};
    if (!alreadySeen && state && obj.efek) {
      const before = { ...state.getSnapshot().indikator };
      state.terapkanEfek(obj.efek, obj.id);
      const after = state.getSnapshot().indikator;
      delta = computeActualDelta(before, after, obj.efek);
      this.lastDelta = delta;
      persistCurrentState();
    }

    this.renderChrome();

    const dim = document.createElement('div');
    dim.className = 'nf-dim';
    const panel = document.createElement('div');
    panel.className = 'nf-panel';
    panel.style.maxWidth = '640px';

    const isChar = obj.nama === 'Kenji' || obj.nama === 'Sachi';
    const kick = document.createElement('div');
    kick.className = 'nf-kick';
    kick.textContent = isChar ? 'DIALOG TOKOH' : 'OBJEK DIPERIKSA';

    const title = document.createElement('div');
    title.className = 'nf-panel-title';
    title.textContent = obj.nama;

    const row = document.createElement('div');
    row.className = 'nf-portrait-row';
    if (isChar) {
      const av = document.createElement('div');
      av.className = 'nf-portrait-avatar';
      const info = CHAR_COLORS[obj.nama] ?? { bg: '#60a5fa', label: '?' };
      av.style.background = info.bg;
      av.textContent = info.label;
      row.appendChild(av);
    }

    const bodyWrap = document.createElement('div');
    bodyWrap.style.flex = '1';
    const p = document.createElement('p');
    p.className = 'nf-panel-body';
    p.textContent = obj.teks;
    bodyWrap.appendChild(p);

    if (!alreadySeen && Object.keys(delta).length > 0) {
      bodyWrap.appendChild(createEffectChips(this.gameData, delta));
    } else if (alreadySeen) {
      const note = document.createElement('div');
      note.style.marginTop = '10px';
      note.style.fontSize = '12px';
      note.style.opacity = '0.7';
      note.textContent = '(Sudah diperiksa sebelumnya — efek hanya berlaku satu kali.)';
      bodyWrap.appendChild(note);
    }

    row.appendChild(bodyWrap);

    const footer = document.createElement('div');
    footer.className = 'nf-panel-footer';
    const allReqDone = this.bab.objek
      .filter((o) => o.wajib)
      .every((o) => this.inspected.has(o.id));
    const closeBtn = document.createElement('button');
    closeBtn.className = 'nf-btn nf-btn-primary nf-btn-sm';
    closeBtn.textContent = allReqDone ? 'Lanjut ke Keputusan →' : 'Tutup';
    closeBtn.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      dim.remove();
      this.modalOpen = false;
      this.lastDelta = {};
      this.renderChrome();
      if (allReqDone && !alreadySeen) {
        this.openDecisionModal();
      }
    });
    footer.appendChild(closeBtn);

    panel.append(kick, title, row, footer);
    dim.appendChild(panel);
    const badge = createQaIdBadge(obj.id);
    if (badge) dim.appendChild(badge);
    this.stage.appendChild(dim);
  }

  private openDecisionModal(): void {
    this.modalOpen = true;
    const kep = this.bab.keputusan;
    const state = getGameState();
    const dim = document.createElement('div');
    dim.className = 'nf-dim';

    const buildChoiceButtons = (): HTMLDivElement => {
      const list = document.createElement('div');
      list.className = 'nf-choices';

      kep.pilihan.forEach((pil, idx) => {
        const isLocked =
          Boolean(state) &&
          hasSyaratCondition(pil.syaratTerkunci) &&
          state!.cekSyarat(pil.syaratTerkunci!);

        const btn = document.createElement('button');
        btn.className = 'nf-choice-btn';
        btn.disabled = isLocked;

        const letter = document.createElement('span');
        letter.className = 'nf-choice-letter';
        letter.textContent = isLocked ? '🔒' : (pil.label ?? String.fromCharCode(65 + idx));

        const textWrap = document.createElement('span');
        textWrap.textContent = pil.teks;
        if (isLocked && pil.alasanTerkunci) {
          const lockNote = document.createElement('span');
          lockNote.className = 'nf-lock-note';
          lockNote.textContent = `Terkunci: ${pil.alasanTerkunci}`;
          textWrap.appendChild(lockNote);
        }

        btn.append(letter, textWrap);
        if (!isLocked) {
          btn.addEventListener('click', () => {
            audioManager.playSfx(this, 'g2_sfx_pilih', 'choice');
            dim.remove();
            this.applyChoiceAndShowResult(pil);
          });
        }
        list.appendChild(btn);
      });

      return list;
    };

    if (kep.modeHp) {
      // Simulasi HP (Bab 1: chat Mika)
      const phone = document.createElement('div');
      phone.className = 'nf-phone-frame';
      const header = document.createElement('div');
      header.className = 'nf-phone-header';
      const av = document.createElement('div');
      av.className = 'nf-avatar-dot';
      av.style.background = CHAR_COLORS[kep.pembicara ?? 'Mika']?.bg ?? '#f472b6';
      av.textContent = (kep.pembicara ?? 'M')[0];
      const info = document.createElement('div');
      const who = document.createElement('div');
      who.style.fontWeight = '800';
      who.textContent = kep.pembicara ?? 'Chat';
      const online = document.createElement('div');
      online.style.fontSize = '11px';
      online.style.color = '#86efac';
      online.textContent = '● Online · Simulasi HP';
      info.append(who, online);
      header.append(av, info);

      const body = document.createElement('div');
      body.className = 'nf-phone-body';
      if (kep.pesanPembuka) {
        const bubble = document.createElement('div');
        bubble.className = 'nf-chat-bubble';
        bubble.textContent = kep.pesanPembuka;
        body.appendChild(bubble);
      }
      const q = document.createElement('div');
      q.style.fontSize = '14px';
      q.style.fontWeight = '700';
      q.style.color = '#fcd34d';
      q.textContent = kep.pertanyaan ?? '';
      body.append(q, buildChoiceButtons());
      phone.append(header, body);
      dim.appendChild(phone);
    } else {
      const panel = document.createElement('div');
      panel.className = 'nf-panel';
      panel.style.maxWidth = '740px';
      const kick = document.createElement('div');
      kick.className = 'nf-kick';
      kick.textContent = 'KEPUTUSAN';
      const row = document.createElement('div');
      row.className = 'nf-portrait-row';
      row.style.marginTop = '10px';
      if (kep.pembicara) {
        const av = document.createElement('div');
        av.className = 'nf-portrait-avatar';
        const info = CHAR_COLORS[kep.pembicara] ?? { bg: '#60a5fa', label: '?' };
        av.style.background = info.bg;
        av.textContent = info.label;
        row.appendChild(av);
      }
      const qWrap = document.createElement('div');
      qWrap.style.flex = '1';
      const q = document.createElement('div');
      q.className = 'nf-panel-title';
      q.style.fontSize = '21px';
      q.textContent = kep.pertanyaan ?? '';
      qWrap.append(q, buildChoiceButtons());
      row.appendChild(qWrap);
      panel.append(kick, row);
      dim.appendChild(panel);
    }

    const badge = createQaIdBadge(kep.id);
    if (badge) dim.appendChild(badge);
    this.stage.appendChild(dim);
    if (this.decisionReadyBtn) {
      this.decisionReadyBtn.blur();
    }
  }

  private applyChoiceAndShowResult(pil: PilihanKeputusan): void {
    const state = getGameState();
    let delta: Record<string, number> = {};
    if (state) {
      const before = { ...state.getSnapshot().indikator };
      state.terapkanEfek(pil.efek, pil.id);
      const after = state.getSnapshot().indikator;
      delta = computeActualDelta(before, after, pil.efek);
      this.lastDelta = delta;
      persistCurrentState();
    }

    this.renderChrome();

    const dim = document.createElement('div');
    dim.className = 'nf-dim';
    const panel = document.createElement('div');
    panel.className = 'nf-panel';
    panel.style.maxWidth = '640px';

    const kick = document.createElement('div');
    kick.className = 'nf-kick';
    kick.textContent = 'YANG TERJADI';

    const row = document.createElement('div');
    row.className = 'nf-portrait-row';
    row.style.marginTop = '12px';

    const av = document.createElement('div');
    av.className = 'nf-portrait-avatar';
    av.style.background = '#fb923c';
    av.textContent = 'N';
    const moodLbl = document.createElement('small');
    moodLbl.textContent = pil.mood ?? 'netral';
    av.appendChild(moodLbl);

    const bodyWrap = document.createElement('div');
    bodyWrap.style.flex = '1';
    const p = document.createElement('p');
    p.className = 'nf-panel-body';
    p.style.fontSize = '18px';
    p.style.fontWeight = '600';
    p.textContent = pil.reaksi;
    bodyWrap.appendChild(p);
    bodyWrap.appendChild(createEffectChips(this.gameData, delta, pil.efek.flag));

    row.append(av, bodyWrap);

    const footer = document.createElement('div');
    footer.className = 'nf-panel-footer';
    const nextTarget = pil.lanjutKe ?? this.bab.keputusan.lanjutKe ?? this.bab.lanjutKe ?? 'ending';
    const nextBtn = document.createElement('button');
    nextBtn.className = 'nf-btn nf-btn-primary';
    nextBtn.textContent = 'Lanjut →';
    nextBtn.addEventListener('click', () => {
      audioManager.playSfx(this, 'g2_sfx_klik', 'click');
      dim.remove();
      this.modalOpen = false;
      goToTarget(this, nextTarget);
    });
    footer.appendChild(nextBtn);

    panel.append(kick, row, footer);
    dim.appendChild(panel);
    const badge = createQaIdBadge(pil.id);
    if (badge) dim.appendChild(badge);
    this.stage.appendChild(dim);
  }
}
