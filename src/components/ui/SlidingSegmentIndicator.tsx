import { useEffect, useRef, useState } from 'react';

interface SlidingSegmentIndicatorProps {
  activeIndex: number;
  containerRef: React.RefObject<HTMLElement | null>;
  pillClassName?: string;
  pillStyle?: React.CSSProperties;
}

/**
 * Renders a smooth gliding indicator pill behind the currently selected child button
 * inside a connected segmented control or tab bar.
 */
export function SlidingSegmentIndicator({
  activeIndex,
  containerRef,
  pillClassName = '',
  pillStyle,
}: SlidingSegmentIndicatorProps) {
  const [rect, setRect] = useState<{ left: number; width: number; top: number; height: number } | null>(null);
  const [animateMove, setAnimateMove] = useState(false);
  const rafRef = useRef<number | null>(null);
  const prevIndexRef = useRef<number>(activeIndex);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const indexChanged = prevIndexRef.current !== activeIndex;
    prevIndexRef.current = activeIndex;

    const measure = (shouldAnimate: boolean) => {
      const buttons = Array.from(container.querySelectorAll<HTMLElement>('[data-segment-item="true"]'));
      const activeEl = buttons[activeIndex];
      if (!activeEl || activeEl.offsetWidth <= 0) {
        setRect(null);
        return;
      }

      if (!shouldAnimate) {
        setAnimateMove(false);
      }

      setRect({
        left: activeEl.offsetLeft,
        width: activeEl.offsetWidth,
        top: activeEl.offsetTop,
        height: activeEl.offsetHeight,
      });

      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = window.requestAnimationFrame(() => {
        setAnimateMove(true);
        rafRef.current = null;
      });
    };

    measure(indexChanged);

    const handleResize = () => measure(false);

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(handleResize);
      ro.observe(container);
      const buttons = Array.from(container.querySelectorAll<HTMLElement>('[data-segment-item="true"]'));
      buttons.forEach((btn) => ro.observe(btn));
      window.addEventListener('orientationchange', handleResize);
      return () => {
        ro.disconnect();
        window.removeEventListener('orientationchange', handleResize);
        if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      };
    }
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [activeIndex, containerRef]);

  if (!rect || rect.width <= 0) return null;

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 left-0 z-0 clinic-segment-pill ${
        animateMove ? 'clinic-segment-pill-ready' : ''
      } ${pillClassName}`}
      style={{
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
        ...pillStyle,
      }}
    />
  );
}
