import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useClinic } from '../../context/ClinicContext';
import {
  buildSpotlightSvgPath,
  clampSpotlightRect,
  computeCardPlacement,
  unionSpotlightRects,
  type SpotlightRect,
} from '../../utils/tourSpotlight';
import { MOTION_DURATIONS } from '../../utils/motion';
import { BarcodeScanIcon } from '../icons/ClinicIcons';
import { CameraScannerModal } from '../receive/CameraScannerModal';
import { useAnimatedPresence } from '../ui/useAnimatedPresence';

interface TourStepConfig {
  title: string;
  body: string;
  tab: 'home' | 'receive' | 'shelf';
  selectors: string[];
  mobileSelectors?: string[];
  fallbackSelector?: string;
  padding?: number;
  mobilePadding?: number;
  radius?: number;
  preferSide?: 'auto' | 'right' | 'left' | 'above' | 'below';
  mobilePreferSide?: 'auto' | 'right' | 'left' | 'above' | 'below';
}

const TOUR_STEPS: TourStepConfig[] = [
  {
    title: 'Welcome',
    body: 'Public preview demo. Sample counts only.',
    tab: 'home',
    selectors: ['[data-tour="home-header"]'],
    fallbackSelector: '[data-tour="home-radar"]',
    padding: 0,
    radius: 18,
    preferSide: 'auto',
  },
  {
    title: 'Low stock',
    body: 'Empty and low items show here.',
    tab: 'home',
    selectors: ['[data-tour="radar-out"]', '[data-tour="radar-low"]'],
    fallbackSelector: '[data-tour="home-radar"]',
    padding: 6,
    radius: 18,
    preferSide: 'right',
    mobilePreferSide: 'below',
  },
  {
    title: 'Copy list',
    body: 'Tap Copy list to send in Viber or Messenger.',
    tab: 'home',
    selectors: ['[data-tour="copy-restock-btn"]'],
    padding: 8,
    radius: 16,
    preferSide: 'above',
    mobilePreferSide: 'above',
  },
  {
    title: 'Scan box',
    body: 'Opens the camera to read barcodes or QR codes.',
    tab: 'receive',
    selectors: ['[data-tour="receive-scan-btn"]'],
    padding: 8,
    radius: 16,
    preferSide: 'below',
    mobilePreferSide: 'below',
  },
  {
    title: 'Park receipt',
    body: 'Busy? Snap a receipt photo and check it later.',
    tab: 'receive',
    selectors: ['[data-tour="receive-park-btn"]', '[data-tour="receive-receipts"]'],
    mobileSelectors: ['[data-tour="receive-park-btn"]'],
    fallbackSelector: '[data-tour="receive-park-btn"]',
    padding: 8,
    radius: 16,
    preferSide: 'below',
    mobilePreferSide: 'below',
  },
  {
    title: 'Shelf check',
    body: 'Tap − or + to count. Saves right away.',
    tab: 'shelf',
    selectors: ['[data-tour="shelf-filters"]', '[data-tour="shelf-first-item"]'],
    fallbackSelector: '[data-tour="shelf-filters"]',
    padding: 8,
    radius: 18,
    preferSide: 'below',
    mobilePreferSide: 'below',
  },
  {
    title: 'Watch again',
    body: 'Tap Watch demo anytime.',
    tab: 'home',
    selectors: ['[data-tour="watch-demo-btn"]'],
    padding: 8,
    radius: 16,
    preferSide: 'below',
    mobilePreferSide: 'below',
  },
];

function getStepTargetConfig(step: TourStepConfig, viewportWidth: number) {
  const isMobile = viewportWidth < 900;
  return {
    selectors: isMobile && step.mobileSelectors ? step.mobileSelectors : step.selectors,
    padding: isMobile && step.mobilePadding !== undefined ? step.mobilePadding : (step.padding ?? 8),
    preferSide: isMobile && step.mobilePreferSide ? step.mobilePreferSide : (step.preferSide ?? 'auto'),
  };
}

function findVisibleNodes(selectors: string[], fallback?: string): HTMLElement[] {
  const collect = (list: string[]): HTMLElement[] => {
    const found: HTMLElement[] = [];
    for (const selector of list) {
      const nodes = document.querySelectorAll(selector);
      for (const node of nodes) {
        if (!(node instanceof HTMLElement)) continue;
        const box = node.getBoundingClientRect();
        if (box.width > 1 && box.height > 1) {
          found.push(node);
          break;
        }
      }
    }
    return found;
  };

  const primary = collect(selectors);
  if (primary.length > 0) return primary;
  if (fallback) return collect([fallback]);
  return [];
}

function clipRectToScrollAncestors(node: HTMLElement): SpotlightRect | null {
  const box = node.getBoundingClientRect();
  let left = box.left;
  let top = box.top;
  let right = box.right;
  let bottom = box.bottom;

  let parent = node.parentElement;
  while (parent && parent !== document.body) {
    const style = window.getComputedStyle(parent);
    const clipsY =
      style.overflowY === 'auto' ||
      style.overflowY === 'scroll' ||
      style.overflowY === 'hidden' ||
      style.overflowY === 'clip';
    const clipsX =
      style.overflowX === 'auto' ||
      style.overflowX === 'scroll' ||
      style.overflowX === 'hidden' ||
      style.overflowX === 'clip';

    if (clipsY || clipsX) {
      const pRect = parent.getBoundingClientRect();
      if (clipsY) {
        top = Math.max(top, pRect.top);
        bottom = Math.min(bottom, pRect.bottom);
      }
      if (clipsX) {
        left = Math.max(left, pRect.left);
        right = Math.min(right, pRect.right);
      }
    }
    parent = parent.parentElement;
  }

  const width = right - left;
  const height = bottom - top;
  if (width <= 2 || height <= 2) return null;

  return { left, top, width, height };
}

function findVisibleRects(selectors: string[], fallback?: string): SpotlightRect[] {
  const rects: SpotlightRect[] = [];
  for (const node of findVisibleNodes(selectors, fallback)) {
    const clipped = clipRectToScrollAncestors(node);
    if (clipped) {
      rects.push(clipped);
    }
  }
  return rects;
}

function measureTopSafeInset(viewportWidth: number, viewportHeight: number): number {
  if (typeof document === 'undefined') {
    return viewportWidth >= 640 ? 96 : 48;
  }
  const strip = document.querySelector('[data-tour-strip="true"]');
  if (strip instanceof HTMLElement) {
    const rect = strip.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom > 0) {
      return Math.min(Math.round(rect.bottom + 8), Math.round(viewportHeight * 0.35));
    }
  }
  return viewportHeight <= 520 ? 52 : 76;
}

function scrollTargetsIntoView(selectors: string[], fallback?: string) {
  const nodes = findVisibleNodes(selectors, fallback);
  if (nodes.length === 0) return;

  const first = nodes[0];
  let parent = first.parentElement;
  while (parent) {
    const style = window.getComputedStyle(parent);
    if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && parent.scrollTop > 0) {
      const parentRect = parent.getBoundingClientRect();
      const firstRect = first.getBoundingClientRect();
      if (firstRect.top < parentRect.top || firstRect.bottom > parentRect.bottom) {
        first.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      }
      break;
    }
    parent = parent.parentElement;
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function ControlledDemoTour() {
  const {
    isDemoActive,
    demoStep,
    setDemoStep,
    setActiveTab,
    endDemo,
  } = useClinic();

  const readViewportSize = () => {
    if (typeof window === 'undefined') {
      return { width: 1280, height: 800 };
    }
    const vv = window.visualViewport;
    return {
      width: Math.ceil(vv?.width ?? window.innerWidth),
      height: Math.ceil(vv?.height ?? window.innerHeight),
    };
  };

  const [demoScannerOpen, setDemoScannerOpen] = useState(false);
  const [viewport, setViewport] = useState(readViewportSize);
  const [renderedCutout, setRenderedCutout] = useState<SpotlightRect | null>(null);
  const [cardHeight, setCardHeight] = useState(190);
  const [topSafeInset, setTopSafeInset] = useState(64);
  const [copiedDuringStep, setCopiedDuringStep] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const currentCutoutRef = useRef<SpotlightRect | null>(null);
  const cachedStepRef = useRef<number>(demoStep);
  const rafRef = useRef<number | null>(null);

  if (isDemoActive) {
    cachedStepRef.current = demoStep;
  }
  const activeStepIndex = isDemoActive ? demoStep : cachedStepRef.current;
  const presence = useAnimatedPresence(isDemoActive, MOTION_DURATIONS.tourExit);

  const current = TOUR_STEPS[activeStepIndex] ?? TOUR_STEPS[0];
  const isFirst = activeStepIndex === 0;
  const isLast = activeStepIndex === TOUR_STEPS.length - 1;

  const animateCutoutTo = useCallback((next: SpotlightRect | null) => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const from = currentCutoutRef.current;
    if (!next || !from || prefersReduced) {
      currentCutoutRef.current = next;
      setRenderedCutout(next);
      return;
    }

    const delta =
      Math.abs(next.left - from.left) +
      Math.abs(next.top - from.top) +
      Math.abs(next.width - from.width) +
      Math.abs(next.height - from.height);

    if (delta < 2) {
      currentCutoutRef.current = next;
      setRenderedCutout(next);
      return;
    }

    const duration = MOTION_DURATIONS.tourGlide;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeInOutCubic(progress);

      const interpolated: SpotlightRect = {
        left: from.left + (next.left - from.left) * eased,
        top: from.top + (next.top - from.top) * eased,
        width: from.width + (next.width - from.width) * eased,
        height: from.height + (next.height - from.height) * eased,
      };
      currentCutoutRef.current = interpolated;
      setRenderedCutout(interpolated);

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, []);

  const measureTarget = useCallback(
    (shouldScroll: boolean = false, allowNullCutout: boolean = false) => {
      if (!isDemoActive) return;
      const { width: vw, height: vh } = readViewportSize();
      setViewport((prev) =>
        prev.width === vw && prev.height === vh ? prev : { width: vw, height: vh }
      );
      setTopSafeInset(measureTopSafeInset(vw, vh));

      const step = TOUR_STEPS[demoStep] ?? TOUR_STEPS[0];
      const target = getStepTargetConfig(step, vw);

      if (shouldScroll) {
        scrollTargetsIntoView(target.selectors, step.fallbackSelector);
      }

      const rects = findVisibleRects(target.selectors, step.fallbackSelector);
      const merged = unionSpotlightRects(rects);
      if (!merged) {
        if (allowNullCutout) {
          animateCutoutTo(null);
        }
        return;
      }
      const clamped = clampSpotlightRect(merged, vw, vh, target.padding);
      animateCutoutTo(clamped);
    },
    [animateCutoutTo, demoStep, isDemoActive]
  );

  useEffect(() => {
    const syncViewport = () => {
      const next = readViewportSize();
      setViewport((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next
      );
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    window.visualViewport?.addEventListener('scroll', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      window.visualViewport?.removeEventListener('scroll', syncViewport);
    };
  }, []);

  useEffect(() => {
    if (!presence.shouldRender) {
      currentCutoutRef.current = null;
      setRenderedCutout(null);
      setCopiedDuringStep(false);
      setDemoScannerOpen(false);
      return;
    }
    if (!isDemoActive) return;

    measureTarget(true, false);

    const timers = [
      window.setTimeout(() => measureTarget(true, false), 24),
      window.setTimeout(() => measureTarget(false, false), 140),
      window.setTimeout(() => measureTarget(false, true), 320),
    ];

    const handleResize = () => measureTarget(false, false);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    window.addEventListener('scroll', handleResize, true);
    window.visualViewport?.addEventListener('resize', handleResize);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      window.removeEventListener('scroll', handleResize, true);
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, [isDemoActive, presence.shouldRender, demoStep, measureTarget]);

  // Track copy button click on Step 3 (index 2)
  useEffect(() => {
    if (!isDemoActive || demoStep !== 2) return;
    const onDocClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-tour="copy-restock-btn"]')) {
        setCopiedDuringStep(true);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [isDemoActive, demoStep]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (!isDemoActive || !cardRef.current) return;
    const node = cardRef.current;

    const updateHeight = () => {
      const nextHeight = Math.round(node.getBoundingClientRect().height);
      if (nextHeight > 0) {
        setCardHeight((prev) => (Math.abs(prev - nextHeight) > 1 ? nextHeight : prev));
      }
    };

    updateHeight();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => updateHeight());
      observer.observe(node);
      return () => observer.disconnect();
    }
  }, [demoStep, isDemoActive, copiedDuringStep, viewport.width, viewport.height]);

  const goToStep = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIndex));
      setDemoScannerOpen(false);
      setDemoStep(clamped);
      setActiveTab(TOUR_STEPS[clamped].tab);
    },
    [setActiveTab, setDemoStep]
  );

  useEffect(() => {
    if (!isDemoActive) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (demoScannerOpen) {
          setDemoScannerOpen(false);
        } else {
          endDemo(false);
        }
      } else if (!demoScannerOpen && event.key === 'ArrowRight' && demoStep < TOUR_STEPS.length - 1) {
        goToStep(demoStep + 1);
      } else if (!demoScannerOpen && event.key === 'ArrowLeft' && demoStep > 0) {
        goToStep(demoStep - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [demoScannerOpen, demoStep, endDemo, goToStep, isDemoActive]);

  if (!presence.shouldRender || typeof document === 'undefined') return null;

  const cutoutRadius = current.radius ?? 18;
  const maskPath = buildSpotlightSvgPath(
    viewport.width,
    viewport.height,
    renderedCutout,
    cutoutRadius
  );

  const activeTarget = getStepTargetConfig(current, viewport.width);

  const placement = computeCardPlacement({
    cutout: renderedCutout,
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    cardHeight,
    maxCardWidth: 380,
    topSafeInset,
    preferSide: activeTarget.preferSide,
  });

  const tourOverlay = !demoScannerOpen ? (
    <div
      className="fixed inset-0 z-[65] pointer-events-none"
      aria-live="polite"
    >
      {/* Uniform full-viewport scrim rendered at root body layer so stacking contexts never dim unevenly */}
      <svg
        width={viewport.width}
        height={viewport.height}
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        preserveAspectRatio="none"
        className="fixed top-0 left-0 w-screen h-[100dvh] pointer-events-none transition-opacity duration-200 ease-out"
        style={{ opacity: presence.isClosing ? 0 : 1 }}
        aria-hidden="true"
      >
        <path
          d={maskPath}
          fillRule="evenodd"
          fill="rgba(18, 29, 52, 0.64)"
          style={{ pointerEvents: presence.isClosing ? 'none' : 'auto' }}
        />
      </svg>

      {/* Highlight ring */}
      {renderedCutout && !presence.isClosing && (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 z-[66] pointer-events-none demo-spotlight-ring"
          style={{
            transform: `translate3d(${renderedCutout.left}px, ${renderedCutout.top}px, 0)`,
            width: `${renderedCutout.width}px`,
            height: `${renderedCutout.height}px`,
            borderRadius: `${cutoutRadius}px`,
          }}
        />
      )}

      {/* Short, calm step card */}
      <div
        ref={cardRef}
        key={activeStepIndex}
        role="dialog"
        aria-label="Demo guide"
        className={`fixed z-[67] ${
          presence.isClosing ? 'pointer-events-none animate-tour-card-exit' : 'pointer-events-auto animate-tour-card-pop'
        }`}
        style={{
          top: `${placement.top}px`,
          left: `${placement.left}px`,
          width: `${placement.width}px`,
          transitionProperty: 'top, left',
          transitionDuration: `${MOTION_DURATIONS.tourCardMove}ms`,
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
            {placement.arrowDirection === 'up' && (
              <svg
                aria-hidden="true"
                width="30"
                height="20"
                viewBox="0 0 30 20"
                className="absolute -top-[18px] demo-arrow-up z-10 pointer-events-none drop-shadow-md"
                style={{ left: `${placement.arrowOffset - 15}px` }}
              >
                <path
                  d="M3 19 L15 3 L27 19 Z"
                  fill="#F2B441"
                  stroke="#1B2A4A"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {placement.arrowDirection === 'down' && (
              <svg
                aria-hidden="true"
                width="30"
                height="20"
                viewBox="0 0 30 20"
                className="absolute -bottom-[18px] demo-arrow-down z-10 pointer-events-none drop-shadow-md"
                style={{ left: `${placement.arrowOffset - 15}px` }}
              >
                <path
                  d="M3 1 L15 17 L27 1 Z"
                  fill="#F2B441"
                  stroke="#1B2A4A"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {placement.arrowDirection === 'left' && (
              <svg
                aria-hidden="true"
                width="20"
                height="30"
                viewBox="0 0 20 30"
                className="absolute -left-[18px] demo-arrow-left z-10 pointer-events-none drop-shadow-md"
                style={{ top: `${placement.arrowOffset - 15}px` }}
              >
                <path
                  d="M19 3 L3 15 L19 27 Z"
                  fill="#F2B441"
                  stroke="#1B2A4A"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {placement.arrowDirection === 'right' && (
              <svg
                aria-hidden="true"
                width="20"
                height="30"
                viewBox="0 0 20 30"
                className="absolute -right-[18px] demo-arrow-right z-10 pointer-events-none drop-shadow-md"
                style={{ top: `${placement.arrowOffset - 15}px` }}
              >
                <path
                  d="M1 3 L17 15 L1 27 Z"
                  fill="#F2B441"
                  stroke="#1B2A4A"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              </svg>
            )}

            <div
              className="relative rounded-2xl border-2 p-4 xshort:p-3 shadow-2xl space-y-2.5 xshort:space-y-1.5 max-h-[calc(100dvh-20px)] overflow-y-auto overscroll-contain"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--accent-primary)',
                boxShadow: '0 18px 40px rgba(18, 29, 52, 0.32)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p
                      className="type-sm font-semibold tabular-nums"
                      style={{ color: 'var(--accent-secondary)' }}
                    >
                      {activeStepIndex + 1} / {TOUR_STEPS.length}
                    </p>
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {TOUR_STEPS.map((_, idx) => (
                        <span
                          key={idx}
                          className="h-1.5 rounded-full tour-dot-transition"
                          style={{
                            width: idx === activeStepIndex ? '16px' : '6px',
                            backgroundColor:
                              idx === activeStepIndex
                                ? 'var(--accent-primary)'
                                : idx < activeStepIndex
                                  ? 'var(--accent-secondary)'
                                  : 'var(--border-hairline)',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <h2
                    className="type-heading xshort:text-[16px] font-extrabold mt-0.5"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {current.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => endDemo(false)}
                  aria-label="Close demo"
                  className="min-w-[36px] min-h-[36px] -mt-1 -mr-1 flex items-center justify-center rounded-lg hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-5 h-5 icon-x" />
                </button>
              </div>

              <p className="type-body xshort:text-[13.5px] xshort:leading-snug" style={{ color: 'var(--text-muted)' }}>
                {current.body}
              </p>

              {demoStep === 2 && copiedDuringStep && (
                <div
                  className="px-3 py-2 xshort:py-1.5 rounded-xl type-sm font-semibold flex items-center gap-2 animate-tour-check-pop"
                  style={{
                    backgroundColor: 'var(--status-ok-tint)',
                    color: 'var(--status-ok)',
                  }}
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Copied! Ready to paste.</span>
                </div>
              )}

              {demoStep === 3 && (
                <button
                  type="button"
                  onClick={() => setDemoScannerOpen(true)}
                  className="w-full min-h-[44px] xshort:min-h-[36px] px-4 rounded-xl border font-semibold type-sm flex items-center justify-center gap-2 clinic-transition-press cursor-pointer"
                  style={{
                    backgroundColor: 'var(--status-low-tint)',
                    borderColor: 'var(--accent-primary)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <BarcodeScanIcon className="w-4 h-4" />
                  <span>Try scanner now</span>
                </button>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 xshort:pt-0.5">
                <button
                  type="button"
                  onClick={() => endDemo(false)}
                  className="min-h-[40px] xshort:min-h-[36px] px-2 type-sm font-semibold clinic-transition-press cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Skip
                </button>

                <div className="flex items-center gap-2">
                  {!isFirst && (
                    <button
                      type="button"
                      onClick={() => goToStep(demoStep - 1)}
                      className="min-h-[42px] xshort:min-h-[36px] px-3 rounded-xl border type-sm font-semibold flex items-center gap-1 clinic-transition-press cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (isLast) {
                        endDemo(true);
                      } else {
                        goToStep(demoStep + 1);
                      }
                    }}
                    className="min-h-[42px] xshort:min-h-[36px] px-4 rounded-xl type-sm font-semibold flex items-center gap-1 clinic-cta cursor-pointer"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span>{isLast ? 'Done' : 'Next'}</span>
                    {!isLast && <ChevronRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
  ) : null;

  return (
    <>
      {tourOverlay && createPortal(tourOverlay, document.body)}

      {/* Real scanner launched from Watch Demo Step 4 in safe mode */}
      <CameraScannerModal
        open={demoScannerOpen}
        mode="demo"
        title="Scanner preview"
        subtitle="Test your camera or tap a sample below"
        onClose={() => setDemoScannerOpen(false)}
      />
    </>
  );
}
