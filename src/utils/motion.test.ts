import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTourGlideDuration,
  easeTourSettle,
  HOLD_REPEAT,
  MOTION_DURATIONS,
  MOTION_SCALE,
  scaleDuration,
} from './motion';

test('scaleDuration slows base timings by 3.0x duration (2x slower than 1.5x)', () => {
  assert.equal(MOTION_SCALE, 3.0);
  assert.equal(scaleDuration(240), 720);
  assert.equal(scaleDuration(420), 1260);
  assert.equal(scaleDuration(560), 1680);
  assert.equal(MOTION_DURATIONS.fast, 720);
  assert.equal(MOTION_DURATIONS.med, 1260);
  assert.equal(MOTION_DURATIONS.slow, 1680);
});

test('watch demo tour durations use balanced 440-550ms choreography with 3-beat stagger', () => {
  assert.equal(MOTION_DURATIONS.tourGlide, 500);
  assert.equal(MOTION_DURATIONS.tourGlideMin, 440);
  assert.equal(MOTION_DURATIONS.tourGlideMax, 550);
  assert.equal(MOTION_DURATIONS.tourCardMove, 480);
  assert.equal(MOTION_DURATIONS.tourCardDelay, 80);
  assert.equal(MOTION_DURATIONS.tourCopyReveal, 280);
  assert.equal(MOTION_DURATIONS.tourCopyDelay, 140);
  assert.equal(MOTION_DURATIONS.tourEnter, 280);
  assert.equal(MOTION_DURATIONS.tourExit, 240);
  assert.ok(MOTION_DURATIONS.tourCardDelay < MOTION_DURATIONS.tourCopyDelay);
});

test('computeTourGlideDuration scales smoothly inside 440-550ms band', () => {
  assert.equal(computeTourGlideDuration(0), 440);
  assert.equal(computeTourGlideDuration(80), 440);
  assert.equal(computeTourGlideDuration(360), 495);
  assert.equal(computeTourGlideDuration(640), 550);
  assert.equal(computeTourGlideDuration(1200), 550);
});

test('easeTourSettle starts smoothly, stays monotonic, and lands cleanly without snapping', () => {
  assert.equal(easeTourSettle(0), 0);
  assert.equal(easeTourSettle(1), 1);
  const q1 = easeTourSettle(0.25);
  const mid = easeTourSettle(0.5);
  const q3 = easeTourSettle(0.75);
  assert.ok(q1 > 0.2 && q1 < 0.5, `Expected gentle start at 0.25, got ${q1}`);
  assert.ok(mid > q1 && mid < q3);
  assert.ok(q3 > 0.85 && q3 < 1);
});

test('hold repeat timings give calm initial delay before repeating', () => {
  assert.ok(HOLD_REPEAT.initialDelayMs >= 400);
  assert.ok(HOLD_REPEAT.intervalMs >= 100 && HOLD_REPEAT.intervalMs < HOLD_REPEAT.initialDelayMs);
});

test('pin shake clear timeout lasts at least as long as the slowed shake', () => {
  assert.ok(MOTION_DURATIONS.pinShakeClear >= scaleDuration(320));
});
