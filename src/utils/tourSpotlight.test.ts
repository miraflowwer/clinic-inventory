import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSpotlightSvgPath,
  clampSpotlightRect,
  computeCardPlacement,
  resolveViewportProfile,
  spotlightDistance,
  unionSpotlightRects,
} from './tourSpotlight';

test('clampSpotlightRect expands with padding and stays inside viewport bounds', () => {
  const clamped = clampSpotlightRect(
    { left: 2, top: 2, width: 100, height: 50 },
    390,
    844,
    10
  );
  assert.equal(clamped.left, 4);
  assert.equal(clamped.top, 4);
  assert.equal(clamped.width, 108);
  assert.equal(clamped.height, 58);
});

test('unionSpotlightRects merges multiple element rects and ignores empty ones', () => {
  const union = unionSpotlightRects([
    { left: 20, top: 100, width: 300, height: 50 },
    { left: 24, top: 170, width: 280, height: 64 },
    { left: 0, top: 0, width: 0, height: 0 },
  ]);
  assert.deepEqual(union, {
    left: 20,
    top: 100,
    width: 300,
    height: 134,
  });
  assert.equal(unionSpotlightRects([]), null);
});

test('buildSpotlightSvgPath produces outer rectangle and inner rounded hole', () => {
  const path = buildSpotlightSvgPath(
    1440,
    900,
    { left: 100, top: 120, width: 240, height: 80 },
    16
  );
  assert.match(path, /^M0,0 H1440 V900 H0 Z M116,120/);
  assert.match(path, /A16,16 0 0 1/);

  const fullOnly = buildSpotlightSvgPath(390, 844, null);
  assert.equal(fullOnly, 'M0,0 H390 V844 H0 Z');
});

test('computeCardPlacement places card beside left-column radar on wide screens', () => {
  const placement = computeCardPlacement({
    cutout: { left: 80, top: 60, width: 380, height: 700 },
    viewportWidth: 1440,
    viewportHeight: 900,
    cardHeight: 220,
  });
  assert.equal(placement.arrowDirection, 'left');
  assert.ok(placement.left >= 460);
  assert.ok(placement.left + placement.width <= 1440 - 12);
});

test('computeCardPlacement places card above bottom Watch demo button on mobile', () => {
  const placement = computeCardPlacement({
    cutout: { left: 12, top: 790, width: 176, height: 42 },
    viewportWidth: 390,
    viewportHeight: 844,
    cardHeight: 230,
  });
  assert.equal(placement.arrowDirection, 'down');
  assert.ok(placement.top + 230 <= 790);
  assert.ok(placement.left >= 12);
  assert.ok(placement.left + placement.width <= 390 - 12);
});

test('computeCardPlacement places card below top receive controls on mobile', () => {
  const placement = computeCardPlacement({
    cutout: { left: 20, top: 110, width: 350, height: 110 },
    viewportWidth: 390,
    viewportHeight: 844,
    cardHeight: 240,
  });
  assert.equal(placement.arrowDirection, 'up');
  assert.ok(placement.top >= 220);
});

test('computeCardPlacement respects topSafeInset below the tour safety strip', () => {
  const placement = computeCardPlacement({
    cutout: { left: 40, top: 44, width: 380, height: 96 },
    viewportWidth: 1440,
    viewportHeight: 900,
    cardHeight: 220,
    topSafeInset: 52,
  });
  assert.ok(placement.top >= 52);
});

test('computeCardPlacement places Step 2 mobile card above Copy restock list button pointing down', () => {
  const placement = computeCardPlacement({
    cutout: { left: 28, top: 644, width: 334, height: 56 },
    viewportWidth: 390,
    viewportHeight: 844,
    cardHeight: 220,
    topSafeInset: 72,
    preferSide: 'above',
  });
  assert.equal(placement.arrowDirection, 'down');
  assert.ok(placement.top + 220 <= 644 - 20);
  assert.ok(placement.top >= 72);
});

test('computeCardPlacement keeps tour card strictly onscreen and beside target on landscape phones', () => {
  const placement = computeCardPlacement({
    cutout: { left: 24, top: 140, width: 290, height: 48 },
    viewportWidth: 667,
    viewportHeight: 375,
    cardHeight: 210,
    topSafeInset: 96,
    preferSide: 'below',
  });
  assert.equal(placement.arrowDirection, 'left');
  assert.ok(placement.left >= 24 + 290);
  assert.ok(placement.top >= 12);
  assert.ok(placement.top + 210 <= 375 - 12);
  assert.ok(placement.left + placement.width <= 667 - 12);
});

test('computeCardPlacement clamps card inside short landscape viewport even in tight fallback', () => {
  const placement = computeCardPlacement({
    cutout: { left: 20, top: 120, width: 620, height: 220 },
    viewportWidth: 667,
    viewportHeight: 375,
    cardHeight: 220,
    topSafeInset: 100,
    preferSide: 'below',
  });
  assert.ok(placement.top >= 12);
  assert.ok(placement.top + 220 <= 375 - 12);
});

test('computeCardPlacement keeps fuller 8-step caption card onscreen on 375x667 mobile', () => {
  const placement = computeCardPlacement({
    cutout: { left: 16, top: 96, width: 343, height: 140 },
    viewportWidth: 375,
    viewportHeight: 667,
    cardHeight: 320,
    maxCardWidth: 400,
    topSafeInset: 48,
    preferSide: 'below',
  });
  assert.equal(placement.arrowDirection, 'up');
  assert.ok(placement.left >= 12);
  assert.ok(placement.left + placement.width <= 375 - 12);
  assert.ok(placement.top >= 48);
  assert.ok(placement.top + 320 <= 667 - 12);
});

test('resolveViewportProfile classifies all four screen and orientation profiles', () => {
  assert.equal(resolveViewportProfile(390, 844), 'portrait-phone');
  assert.equal(resolveViewportProfile(844, 390), 'landscape-phone');
  assert.equal(resolveViewportProfile(915, 412), 'landscape-phone');
  assert.equal(resolveViewportProfile(768, 1024), 'tablet-portrait');
  assert.equal(resolveViewportProfile(1440, 900), 'wide-desktop');
  assert.equal(
    spotlightDistance(
      { left: 0, top: 0, width: 100, height: 100 },
      { left: 300, top: 400, width: 100, height: 100 }
    ),
    500
  );
});

test('computeCardPlacement clears bottomSafeInset on portrait phones and returns matching maxHeight', () => {
  const placement = computeCardPlacement({
    cutout: { left: 20, top: 96, width: 350, height: 120 },
    viewportWidth: 390,
    viewportHeight: 844,
    cardHeight: 280,
    topSafeInset: 72,
    bottomSafeInset: 88,
    preferSide: 'below',
  });
  assert.equal(placement.profile, 'portrait-phone');
  assert.equal(placement.arrowDirection, 'up');
  assert.ok(placement.top + 280 <= 844 - 88);
  assert.equal(placement.maxHeight, 844 - 72 - 88);
});

test('computeCardPlacement adapts cleanly for tablet portrait vertical flow', () => {
  const placement = computeCardPlacement({
    cutout: { left: 80, top: 120, width: 608, height: 160 },
    viewportWidth: 768,
    viewportHeight: 1024,
    cardHeight: 260,
    topSafeInset: 84,
    bottomSafeInset: 12,
  });
  assert.equal(placement.profile, 'tablet-portrait');
  assert.equal(placement.arrowDirection, 'up');
  assert.ok(placement.width <= 380);
  assert.ok(placement.top >= 280);
});


