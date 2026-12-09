import test from 'node:test';
import assert from 'node:assert/strict';
import { planSceneJump, type SceneSummary } from '../src/systems/qaHelpers.ts';

test('planSceneJump memilih scene tujuan dan menandai scene aktif lain untuk dihentikan', () => {
  const scenes: SceneSummary[] = [
    { key: 'BootScene', active: false, paused: false, sleeping: false },
    { key: 'MainMenuScene', active: true, paused: false, sleeping: false },
    { key: 'BabScene', active: false, paused: false, sleeping: false },
    { key: 'HudOverlay', active: false, paused: true, sleeping: false },
  ];

  const plan = planSceneJump(scenes, 'bab', 'bab_1');
  assert.equal(plan.targetSceneKey, 'BabScene');
  assert.deepEqual(plan.scenesToStop, ['MainMenuScene', 'HudOverlay']);
});

test('planSceneJump memprioritaskan kecocokan key persis dan tidak menghentikan target yang sama', () => {
  const scenes: SceneSummary[] = [
    { key: 'bab_1', active: true, paused: false, sleeping: false },
    { key: 'BabScene', active: false, paused: false, sleeping: true },
  ];

  const plan = planSceneJump(scenes, 'bab', 'bab_1');
  assert.equal(plan.targetSceneKey, 'bab_1');
  assert.deepEqual(plan.scenesToStop, ['BabScene']);
});

test('planSceneJump mengembalikan null dan tidak menghentikan scene bila target belum terdaftar', () => {
  const scenes: SceneSummary[] = [
    { key: 'BootScene', active: false, paused: false, sleeping: false },
    { key: 'MainMenuScene', active: true, paused: false, sleeping: false },
  ];

  const plan = planSceneJump(scenes, 'bab', 'bab_1');
  assert.equal(plan.targetSceneKey, null);
  assert.deepEqual(plan.scenesToStop, []);
});
