import test from 'node:test';
import assert from 'node:assert/strict';
import type { GameData } from '../src/types/index.ts';
import {
  createGameState,
  getGameState,
  initState,
} from '../src/systems/state.ts';

function buatSampleGameData(): GameData {
  return {
    indikator: [
      { id: 'empati', nama: 'Empati', nilaiAwal: 3, min: 0, max: 5 },
      { id: 'waspada', nama: 'Waspada', nilaiAwal: 2, min: 1, max: 4 },
    ],
    flag: {
      sudah_lapor: false,
    },
    ending: [
      {
        id: 'ending_terbaik',
        judul: 'Aman & Peduli',
        syarat: {
          indikator: {
            empati: { min: 4, max: 5 },
          },
          flag: {
            sudah_lapor: true,
          },
        },
        debriefId: 'debrief_terbaik',
      },
      {
        id: 'ending_rahasia_tanpa_flag',
        judul: 'Diam-Diam Waspada',
        syarat: {
          indikator: {
            waspada: { min: 4 },
          },
          flag: {
            kena_tipu: false,
          },
        },
        debriefId: 'debrief_waspada',
      },
      {
        id: 'ending_umum',
        judul: 'Akhir Umum',
        syarat: {},
        debriefId: 'debrief_umum',
      },
    ],
    debrief: [
      {
        id: 'debrief_terbaik',
        refleksi: 'Keputusan tepat dan penuh empati.',
        tandaBahaya: ['Tautan mencurigakan'],
        tips: ['Selalu verifikasi sumber'],
      },
      {
        id: 'debrief_waspada',
        refleksi: 'Berhasil waspada namun tetap hati-hati.',
        tandaBahaya: ['Desakan waktu'],
        tips: ['Ceritakan ke orang terpercaya'],
      },
      {
        id: 'debrief_umum',
        refleksi: 'Coba eksplorasi pilihan lain.',
        tandaBahaya: ['Pesan tak dikenal'],
        tips: ['Cek ulang sebelum bertindak'],
      },
    ],
  };
}

test('menginisialisasi indikator, flag, dan posisi awal dari game.json', () => {
  const store = createGameState(buatSampleGameData());
  const snap = store.getSnapshot();

  assert.deepEqual(snap.indikator, { empati: 3, waspada: 2 });
  assert.deepEqual(snap.flag, { sudah_lapor: false });
  assert.deepEqual(snap.posisi, { tipe: 'menu', id: 'MainMenuScene' });
  assert.equal(snap.riwayat.length, 0);
});

test('menjepit nilai indikator desimal/out-of-bounds dan menolak ID tak dikenal', () => {
  const store = createGameState(buatSampleGameData());

  assert.equal(store.setIndikator('empati', 9), true);
  assert.equal(store.getSnapshot().indikator.empati, 5);

  assert.equal(store.setIndikator('empati', -4), true);
  assert.equal(store.getSnapshot().indikator.empati, 0);

  assert.equal(store.setIndikator('waspada', 0), true);
  assert.equal(store.getSnapshot().indikator.waspada, 1);

  assert.equal(store.setIndikator('waspada', 2.6), true);
  assert.equal(store.getSnapshot().indikator.waspada, 3);

  assert.equal(store.setIndikator('tidak_terdaftar', 4), false);
  assert.equal('tidak_terdaftar' in store.getSnapshot().indikator, false);
});

test('menerapkan efek indikator & flag serta memanggil subscriber', () => {
  const store = createGameState(buatSampleGameData());
  const updates: number[] = [];

  const unsubscribe = store.subscribe((snapshot) => {
    updates.push(snapshot.indikator.empati);
  });

  store.terapkanEfek(
    {
      indikator: { empati: 2 },
      flag: { sudah_lapor: true, flag_uji: true },
    },
    'uji',
  );

  assert.equal(store.getSnapshot().indikator.empati, 5);
  assert.equal(store.getSnapshot().flag.sudah_lapor, true);
  assert.equal(store.getSnapshot().flag.flag_uji, true);
  assert.ok(updates.length >= 1);

  assert.equal(store.hapusFlag('flag_uji'), true);
  assert.equal('flag_uji' in store.getSnapshot().flag, false);
  assert.equal(store.hapusFlag('flag_uji'), false);

  const countBefore = updates.length;
  unsubscribe();
  store.ubahIndikator('empati', -1);
  assert.equal(updates.length, countBefore);
  assert.equal(store.getSnapshot().indikator.empati, 4);
});

test('cekSyarat memperlakukan flag tak terdefinisi sebagai false dan syarat kosong sebagai true', () => {
  const store = createGameState(buatSampleGameData());

  assert.equal(store.cekSyarat({}), true);
  assert.equal(store.cekSyarat({ flag: { kena_tipu: false } }), true);
  assert.equal(store.cekSyarat({ flag: { kena_tipu: true } }), false);

  store.setFlag('kena_tipu', true);
  assert.equal(store.cekSyarat({ flag: { kena_tipu: false } }), false);
  assert.equal(store.cekSyarat({ flag: { kena_tipu: true } }), true);
});

test('evaluasiEnding mengikuti urutan atas-ke-bawah dan mengambil debrief terkait', () => {
  const store = createGameState(buatSampleGameData());

  // Awal: empati=3, waspada=2, sudah_lapor=false -> jatuh ke ending_umum
  const awal = store.evaluasiEnding();
  assert.equal(awal?.ending.id, 'ending_umum');
  assert.equal(awal?.debrief?.id, 'debrief_umum');

  // Naikkan waspada ke 4 (kena_tipu belum diset -> dianggap false) -> ending_rahasia_tanpa_flag
  store.setIndikator('waspada', 4);
  const kedua = store.evaluasiEnding();
  assert.equal(kedua?.ending.id, 'ending_rahasia_tanpa_flag');
  assert.equal(kedua?.debrief?.id, 'debrief_waspada');

  // Penuhi ending_terbaik (paling atas) -> harus menang atas ending_rahasia_tanpa_flag
  store.setIndikator('empati', 5);
  store.setFlag('sudah_lapor', true);
  const ketiga = store.evaluasiEnding();
  assert.equal(ketiga?.ending.id, 'ending_terbaik');
  assert.equal(ketiga?.debrief?.id, 'debrief_terbaik');
});

test('cekSyarat mendukung minimalIndikator untuk aturan ending NAT-FOMO', () => {
  const game = buatSampleGameData();
  game.indikator = [
    { id: 'attention', nama: 'Attention', nilaiAwal: 3, min: 0, max: 5 },
    { id: 'academic', nama: 'Academic', nilaiAwal: 3, min: 0, max: 5 },
    { id: 'finance', nama: 'Finance', nilaiAwal: 2, min: 0, max: 5 },
    { id: 'wellbeing', nama: 'Well-being', nilaiAwal: 2, min: 0, max: 5 },
    { id: 'social', nama: 'Social', nilaiAwal: 3, min: 0, max: 5 },
  ];
  const store = createGameState(game);

  assert.equal(store.cekSyarat({ minimalIndikator: { jumlah: 3, min: 3 } }), true);
  assert.equal(store.cekSyarat({ minimalIndikator: { jumlah: 4, min: 3 } }), false);

  store.setIndikator('social', 2);
  assert.equal(store.cekSyarat({ minimalIndikator: { jumlah: 3, min: 3 } }), false);
});

test('reset mengembalikan state ke kondisi awal dan singleton initState bekerja aman', () => {
  const game = buatSampleGameData();
  const active = initState(game);
  assert.ok(active !== null);
  assert.equal(getGameState(), active);

  active.setIndikator('empati', 0);
  active.setFlag('sudah_lapor', true);
  active.setPosisi({ tipe: 'bab', id: 'bab_1' });
  assert.ok(active.getSnapshot().riwayat.length > 0);

  active.reset();
  const afterReset = active.getSnapshot();
  assert.deepEqual(afterReset.indikator, { empati: 3, waspada: 2 });
  assert.deepEqual(afterReset.flag, { sudah_lapor: false });
  assert.deepEqual(afterReset.posisi, { tipe: 'menu', id: 'MainMenuScene' });
  assert.equal(afterReset.riwayat.length, 0);

  // Kompatibel bila dipanggil tanpa argumen
  assert.equal(initState(), active);
});
