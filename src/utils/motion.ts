/**
 * Shared motion scale and timing constants for the clinic app.
 * Global motion speed is intentionally 3.0x duration (2x slower than 1.5x).
 */
export const MOTION_SCALE = 3.0;

export function scaleDuration(baseMs: number): number {
  return Math.round(baseMs * MOTION_SCALE);
}

export const MOTION_DURATIONS = {
  fast: scaleDuration(240),         // 720ms
  med: scaleDuration(420),          // 1260ms
  slow: scaleDuration(560),         // 1680ms
  sheetEnter: scaleDuration(480),   // 1440ms
  sheetExit: scaleDuration(320),    // 960ms
  modalExit: scaleDuration(280),    // 840ms
  noticeExit: scaleDuration(280),   // 840ms
  rowExit: scaleDuration(280),      // 840ms
  dropdownExit: scaleDuration(240), // 720ms
  // Watch demo tour: balanced brisk-yet-steady choreography (440-550ms glide, 3-beat stagger)
  tourGlide: 500,
  tourGlideMin: 440,
  tourGlideMax: 550,
  tourCardMove: 480,
  tourCardDelay: 80,
  tourCopyReveal: 280,
  tourCopyDelay: 140,
  tourEnter: 280,
  tourExit: 240,
  pinShakeClear: 1040,
} as const;

/**
 * Scales spotlight glide duration cleanly inside 440-550ms based on travel distance
 * so short hops stay brisk and cross-screen jumps stay steady and readable.
 */
export function computeTourGlideDuration(distancePx: number): number {
  const minDist = 80;
  const maxDist = 640;
  const t = Math.max(0, Math.min(1, (distancePx - minDist) / (maxDist - minDist)));
  return Math.round(
    MOTION_DURATIONS.tourGlideMin +
      (MOTION_DURATIONS.tourGlideMax - MOTION_DURATIONS.tourGlideMin) * t
  );
}

/**
 * Evaluates cubic-bezier(0.35, 0.1, 0.25, 1) so spotlight glides start gracefully,
 * cruise smoothly without a snappy kick, and settle steadily into place.
 */
export function easeTourSettle(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const x1 = 0.35;
  const y1 = 0.1;
  const x2 = 0.25;
  const y2 = 1.0;

  const sampleX = (u: number) =>
    3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
  const sampleY = (u: number) =>
    3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
  const sampleDX = (u: number) =>
    3 * (1 - u) * (1 - u) * x1 +
    6 * (1 - u) * u * (x2 - x1) +
    3 * u * u * (1 - x2);

  let u = t;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(u) - t;
    if (Math.abs(err) < 1e-4) break;
    const dx = sampleDX(u);
    if (Math.abs(dx) < 1e-5) break;
    u = Math.max(0, Math.min(1, u - err / dx));
  }
  return sampleY(u);
}

export const HOLD_REPEAT = {
  initialDelayMs: 520,
  intervalMs: 180,
} as const;
