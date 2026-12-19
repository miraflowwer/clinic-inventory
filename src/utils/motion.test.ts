import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLD_REPEAT, MOTION_DURATIONS, MOTION_SCALE, scaleDuration } from './motion';

test('scaleDuration slows base timings by 3.0x duration (2x slower than 1.5x)', () => {
  assert.equal(MOTION_SCALE, 3.0);
  assert.equal(scaleDuration(240), 720);
  assert.equal(scaleDuration(420), 1260);
  assert.equal(scaleDuration(560), 1680);
  assert.equal(MOTION_DURATIONS.fast, 720);
  assert.equal(MOTION_DURATIONS.med, 1260);
  assert.equal(MOTION_DURATIONS.slow, 1680);
});

test('watch demo tour durations are reverted and at least 50% faster than original', () => {
  assert.equal(MOTION_DURATIONS.tourGlide, 280);
  assert.equal(MOTION_DURATIONS.tourCardMove, 260);
  assert.equal(MOTION_DURATIONS.tourExit, 140);
});

test('hold repeat timings give calm initial delay before repeating', () => {
  assert.ok(HOLD_REPEAT.initialDelayMs >= 400);
  assert.ok(HOLD_REPEAT.intervalMs >= 100 && HOLD_REPEAT.intervalMs < HOLD_REPEAT.initialDelayMs);
});

test('pin shake clear timeout lasts at least as long as the slowed shake', () => {
  assert.ok(MOTION_DURATIONS.pinShakeClear >= scaleDuration(320));
});
