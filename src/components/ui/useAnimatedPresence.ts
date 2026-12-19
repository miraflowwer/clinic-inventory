import { useEffect, useState } from 'react';
import { MOTION_DURATIONS } from '../../utils/motion';

/**
 * Keeps a modal, sheet, toast, or panel mounted during its exit animation.
 */
export function useAnimatedPresence(
  isOpen: boolean,
  exitDurationMs: number = MOTION_DURATIONS.sheetExit
) {
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
      return;
    }

    if (!shouldRender) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setShouldRender(false);
      setIsClosing(false);
      return;
    }

    setIsClosing(true);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
      setIsClosing(false);
    }, exitDurationMs);

    return () => window.clearTimeout(timer);
  }, [isOpen, exitDurationMs, shouldRender]);

  return { shouldRender, isClosing };
}
