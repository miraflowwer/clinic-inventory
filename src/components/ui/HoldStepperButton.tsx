import { useCallback, useEffect, useRef, useState } from 'react';
import { HOLD_REPEAT } from '../../utils/motion';

interface HoldStepperButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  onStep: () => void;
  initialDelayMs?: number;
  intervalMs?: number;
}

/**
 * Tactile stepper button that handles both crisp single taps and smooth
 * press-and-hold auto-repeat with visual holding state feedback.
 */
export function HoldStepperButton({
  onStep,
  disabled,
  initialDelayMs = HOLD_REPEAT.initialDelayMs,
  intervalMs = HOLD_REPEAT.intervalMs,
  className = '',
  children,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  ...rest
}: HoldStepperButtonProps) {
  const [isHolding, setIsHolding] = useState(false);
  const [justTapped, setJustTapped] = useState(false);
  const onStepRef = useRef(onStep);
  const delayTimerRef = useRef<number | null>(null);
  const repeatTimerRef = useRef<number | null>(null);
  const tapResetTimerRef = useRef<number | null>(null);
  const didRepeatRef = useRef(false);
  const pointerActiveRef = useRef(false);

  useEffect(() => {
    onStepRef.current = onStep;
  }, [onStep]);

  const stopHold = useCallback(() => {
    if (delayTimerRef.current !== null) {
      window.clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
    if (repeatTimerRef.current !== null) {
      window.clearInterval(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
    pointerActiveRef.current = false;
    setIsHolding(false);
  }, []);

  useEffect(() => {
    if (disabled) {
      stopHold();
    }
  }, [disabled, stopHold]);

  useEffect(() => {
    return () => {
      stopHold();
      if (tapResetTimerRef.current !== null) {
        window.clearTimeout(tapResetTimerRef.current);
      }
    };
  }, [stopHold]);

  const triggerStep = useCallback(() => {
    onStepRef.current();
    setJustTapped(false);
    // Double RAF ensures CSS animation retriggers cleanly on rapid taps
    window.requestAnimationFrame(() => {
      setJustTapped(true);
      if (tapResetTimerRef.current !== null) {
        window.clearTimeout(tapResetTimerRef.current);
      }
      tapResetTimerRef.current = window.setTimeout(() => {
        setJustTapped(false);
      }, 720);
    });
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(e);
    if (disabled || e.button !== 0) return;
    didRepeatRef.current = false;
    pointerActiveRef.current = true;
    setIsHolding(true);

    // Prevent accidental text selection during touch-and-hold
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture issues on synthetic events
    }

    delayTimerRef.current = window.setTimeout(() => {
      if (!pointerActiveRef.current) return;
      didRepeatRef.current = true;
      triggerStep();
      repeatTimerRef.current = window.setInterval(() => {
        triggerStep();
      }, intervalMs);
    }, initialDelayMs);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerUp?.(e);
    const wasActive = pointerActiveRef.current;
    const repeated = didRepeatRef.current;
    stopHold();
    if (wasActive && !repeated && !disabled) {
      triggerStep();
    }
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(e);
    stopHold();
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    onPointerCancel?.(e);
    stopHold();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(e);
    if (disabled) return;
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      e.preventDefault();
      setIsHolding(true);
      triggerStep();
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    onKeyUp?.(e);
    if (e.key === 'Enter' || e.key === ' ') {
      setIsHolding(false);
    }
  };

  return (
    <button
      {...rest}
      type="button"
      disabled={disabled}
      data-holding={isHolding ? 'true' : undefined}
      data-tapped={justTapped ? 'true' : undefined}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      className={`clinic-stepper-btn select-none touch-manipulation ${className}`}
    >
      {children}
    </button>
  );
}
