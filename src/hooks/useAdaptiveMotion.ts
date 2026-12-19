import { useEffect } from 'react';

interface NetworkInformationLike {
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

type NavigatorWithExtras = Navigator & {
  connection?: NetworkInformationLike;
  getBattery?: () => Promise<BatteryManagerLike>;
};

let overlayPauseCount = 0;
let envShouldPause = false;

function applyBackdropPausedState(): void {
  if (typeof document === 'undefined') return;
  const shouldPause = envShouldPause || overlayPauseCount > 0;
  document.documentElement.dataset.backdropPaused = shouldPause ? 'true' : 'false';
}

export function acquireBackdropPause(): () => void {
  overlayPauseCount += 1;
  applyBackdropPausedState();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    overlayPauseCount = Math.max(0, overlayPauseCount - 1);
    applyBackdropPausedState();
  };
}

export function useBackdropPause(active: boolean = true): void {
  useEffect(() => {
    if (!active) return;
    return acquireBackdropPause();
  }, [active]);
}

export function useAdaptiveMotion(): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const nav = navigator as NavigatorWithExtras;
    const motionMql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let isBatteryLow = false;
    let batteryRef: BatteryManagerLike | null = null;

    const recompute = () => {
      const hidden = document.hidden;
      const reducedMotion = Boolean(motionMql?.matches);
      const saveData = Boolean(nav.connection?.saveData);
      envShouldPause = hidden || reducedMotion || saveData || isBatteryLow;
      applyBackdropPausedState();
    };

    const handleBatteryUpdate = () => {
      if (!batteryRef) return;
      isBatteryLow = !batteryRef.charging && batteryRef.level <= 0.2;
      recompute();
    };

    recompute();

    document.addEventListener('visibilitychange', recompute);
    if (motionMql) {
      if (typeof motionMql.addEventListener === 'function') {
        motionMql.addEventListener('change', recompute);
      } else {
        motionMql.addListener(recompute);
      }
    }

    const conn = nav.connection;
    conn?.addEventListener?.('change', recompute);

    let cancelled = false;
    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((battery) => {
          if (cancelled) return;
          batteryRef = battery;
          handleBatteryUpdate();
          battery.addEventListener('levelchange', handleBatteryUpdate);
          battery.addEventListener('chargingchange', handleBatteryUpdate);
        })
        .catch(() => {
          // Battery API unavailable or restricted
        });
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', recompute);
      if (motionMql) {
        if (typeof motionMql.removeEventListener === 'function') {
          motionMql.removeEventListener('change', recompute);
        } else {
          motionMql.removeListener(recompute);
        }
      }
      conn?.removeEventListener?.('change', recompute);
      if (batteryRef) {
        batteryRef.removeEventListener('levelchange', handleBatteryUpdate);
        batteryRef.removeEventListener('chargingchange', handleBatteryUpdate);
      }
    };
  }, []);
}
