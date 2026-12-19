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
  // Watch demo tour: reverted from 3.0x and sped up to 0.5x of original speed
  tourGlide: 280,
  tourCardMove: 260,
  tourExit: 140,
  pinShakeClear: 1040,
} as const;

export const HOLD_REPEAT = {
  initialDelayMs: 520,
  intervalMs: 180,
} as const;
