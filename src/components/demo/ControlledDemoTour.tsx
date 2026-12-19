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
  phase: string;
  title: string;
  body: string;
  tip: string;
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
    phase: 'Overview',
    title: 'Welcome to Clinic Stock',
    body: 'This safe preview uses sample clinic counts modeled on Orogo Surgical Medical Clinic. It replaces paper notebooks during the 6:00 AM to 12:00 PM shift so the pharmacist and nurse can check stock in seconds on one shared device.',
    tip: 'Feel free to tap around. Closing the demo restores your real counts right away.',
    tab: 'home',
    selectors: ['[data-tour="home-header"]'],
    fallbackSelector: '[data-tour="home-radar"]',
    padding: 4,
    radius: 18,
    preferSide: 'auto',
  },
  {
    phase: 'Before shift',
    title: 'Morning Restock Radar',
    body: 'Items that hit zero or dip below your alert level appear here automatically before clinic opens. Everything is tracked in whole shelf units such as boxes, bottles, or packs—no tablet-by-tablet math required.',
    tip: 'Outside the demo, tap any row to jump straight to that shelf and adjust its count or alert level.',
    tab: 'home',
    selectors: ['[data-tour="radar-out"]', '[data-tour="radar-low"]'],
    fallbackSelector: '[data-tour="home-radar"]',
    padding: 6,
    radius: 18,
    preferSide: 'right',
    mobilePreferSide: 'below',
  },
  {
    phase: 'Reordering',
    title: 'One-Tap Restock List',
    body: 'Instead of copying item names onto paper before noon, tap Copy list to build a neat plain-text order summary. You can paste it straight into Viber or Messenger for suppliers or Doc.',
    tip: 'Try tapping Copy list now—this card will confirm as soon as your message is ready.',
    tab: 'home',
    selectors: ['[data-tour="copy-restock-btn"]'],
    padding: 8,
    radius: 16,
    preferSide: 'above',
    mobilePreferSide: 'above',
  },
  {
    phase: 'Deliveries',
    title: 'Fast Barcode Scanning',
    body: 'When a delivery arrives mid-shift, open Receive and tap Scan box to use the device camera on any barcode or QR code. It finds the matching item quickly without flipping through a logbook.',
    tip: 'Tap Try scanner now below to test your camera safely or try a sample barcode.',
    tab: 'receive',
    selectors: ['[data-tour="receive-scan-btn"]'],
    padding: 8,
    radius: 16,
    preferSide: 'below',
    mobilePreferSide: 'below',
  },
  {
    phase: 'Deliveries',
    title: 'Park Busy-Shift Receipts',
    body: 'If patients are waiting when a supplier drops off stock, tap Park receipt to snap a quick photo of the delivery slip. You can open it later in split-screen mode and log items at your own pace.',
    tip: 'Parked receipt photos stay saved offline on this device until you finish checking them in.',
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
    phase: 'Shelf count',
    title: 'Fast Shelf Check',
    body: 'Walk the shelves with the section filters at the top and tap minus or plus to match what you see. Every adjustment saves immediately on the device, even when clinic Wi-Fi drops out.',
    tip: 'Press and hold minus or plus to change larger counts faster, or tap Undo if you mis-tap.',
    tab: 'shelf',
    selectors: ['[data-tour="shelf-filters"]', '[data-tour="shelf-first-item"]'],
    fallbackSelector: '[data-tour="shelf-filters"]',
    padding: 8,
    radius: 18,
    preferSide: 'below',
    mobilePreferSide: 'below',
  },
  {
    phase: 'Backup',
    title: 'Settings & Offline Backup',
    body: 'Open Settings to organize shelf sections, adjust default low-stock alert thresholds, or export a local backup file. Restore saves you time if the clinic tablet is ever cleared or replaced.',
    tip: 'Save a quick backup file at the end of the week so your counts stay safe offline.',
    tab: 'home',
    selectors: ['[data-tour="settings-btn"]'],
    padding: 8,
    radius: 14,
    preferSide: 'below',
    mobilePreferSide: 'below',
  },
  {
    phase: 'Finish',
    title: 'Replay Anytime',
    body: 'That covers the full morning workflow from opening stock check to weekly backup. Whenever a new helper joins the clinic or you want a quick refresher, tap Watch demo to walk through it again.',
    tip: 'You can tap any progress dot above or use left and right arrow keys to jump between steps.',
    tab: 'home',
    selectors: ['[data-tour="watch-demo-btn"]'],
    padding: 8,
    radius: 14,
    preferSide: 'below',
    mobilePreferSide: 'below',
  },
];

interface ViewportSize {
  width: number;
  height: number;
}

function readViewportSize(): ViewportSize {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 800 };
  }
  const vv = window.visualViewport;
  return {
    width: Math.ceil(vv?.width ?? window.innerWidth),
    height: Math.ceil(vv?.height ?? window.innerHeight),
  };
}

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

function measureTargetNodes(nodes: HTMLElement[]): SpotlightRect[] {
  const rects: SpotlightRect[] = [];
  for (const node of nodes) {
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

function snapTargetsIntoView(nodes: HTMLElement[]) {
  if (nodes.length === 0) return;
  const first = nodes[0];
  let parent = first.parentElement;
  while (parent && parent !== document.body) {
    const style = window.getComputedStyle(parent);
    if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
      const parentRect = parent.getBoundingClientRect();
      const firstRect = first.getBoundingClientRect();
      if (firstRect.top < parentRect.top || firstRect.bottom > parentRect.bottom) {
        first.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
      }
      break;
    }
    parent = parent.parentElement;
  }
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function rectsAlmostEqual(a: SpotlightRect | null, b: SpotlightRect | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.abs(a.left - b.left) < 1 &&
    Math.abs(a.top - b.top) < 1 &&
    Math.abs(a.width - b.width) < 1 &&
    Math.abs(a.height - b.height) < 1
  );
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export function ControlledDemoTour() {
  const {
    isDemoActive,
    demoStep,
    setDemoStep,
    setActiveTab,
    endDemo,
  } = useClinic();

  const [demoScannerOpen, setDemoScannerOpen] = useState(false);
  const [viewport, setViewport] = useState<ViewportSize>(readViewportSize);
  const [targetCutout, setTargetCutout] = useState<SpotlightRect | null>(null);
  const [cardHeight, setCardHeight] = useState(256);
  const [topSafeInset, setTopSafeInset] = useState(64);
  const [copiedDuringStep, setCopiedDuringStep] = useState(false);
  const [cardReadyForGlide, setCardReadyForGlide] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const svgPathRef = useRef<SVGPathElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const currentCutoutRef = useRef<SpotlightRect | null>(null);
  const currentRadiusRef = useRef<number>(18);
  const viewportRef = useRef<ViewportSize>(viewport);
  const cachedStepRef = useRef<number>(demoStep);
  const glideRafRef = useRef<number | null>(null);
  const followRafRef = useRef<number | null>(null);
  const syncRafRef = useRef<number | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  if (isDemoActive) {
    cachedStepRef.current = demoStep;
  }
  const activeStepIndex = isDemoActive ? demoStep : cachedStepRef.current;
  const presence = useAnimatedPresence(isDemoActive, MOTION_DURATIONS.tourExit);

  const current = TOUR_STEPS[activeStepIndex] ?? TOUR_STEPS[0];
  const isFirst = activeStepIndex === 0;
  const isLast = activeStepIndex === TOUR_STEPS.length - 1;
  const cutoutRadius = current.radius ?? 18;

  viewportRef.current = viewport;
  currentRadiusRef.current = cutoutRadius;

  const paintSpotlightDom = useCallback(
    (rect: SpotlightRect | null, radius: number, vp: ViewportSize) => {
      if (svgPathRef.current) {
        svgPathRef.current.setAttribute(
          'd',
          buildSpotlightSvgPath(vp.width, vp.height, rect, radius)
        );
      }
      if (ringRef.current) {
        if (!rect) {
          ringRef.current.style.opacity = '0';
        } else {
          ringRef.current.style.opacity = '1';
          ringRef.current.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
          ringRef.current.style.width = `${rect.width}px`;
          ringRef.current.style.height = `${rect.height}px`;
          ringRef.current.style.borderRadius = `${radius}px`;
        }
      }
    },
    []
  );

  const cancelGlide = useCallback(() => {
    if (glideRafRef.current !== null) {
      window.cancelAnimationFrame(glideRafRef.current);
      glideRafRef.current = null;
    }
  }, []);

  const applySpotlight = useCallback(
    (next: SpotlightRect | null, animate: boolean, radius: number, vp: ViewportSize) => {
      cancelGlide();
      const from = currentCutoutRef.current;

      if (!animate || !next || !from || prefersReducedMotion()) {
        currentCutoutRef.current = next;
        paintSpotlightDom(next, radius, vp);
        return;
      }

      const delta =
        Math.abs(next.left - from.left) +
        Math.abs(next.top - from.top) +
        Math.abs(next.width - from.width) +
        Math.abs(next.height - from.height);

      if (delta < 2) {
        currentCutoutRef.current = next;
        paintSpotlightDom(next, radius, vp);
        return;
      }

      const duration = MOTION_DURATIONS.tourGlide;
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        const eased = easeOutCubic(progress);

        const interpolated: SpotlightRect = {
          left: from.left + (next.left - from.left) * eased,
          top: from.top + (next.top - from.top) * eased,
          width: from.width + (next.width - from.width) * eased,
          height: from.height + (next.height - from.height) * eased,
        };
        currentCutoutRef.current = interpolated;
        paintSpotlightDom(interpolated, radius, vp);

        if (progress < 1) {
          glideRafRef.current = window.requestAnimationFrame(tick);
        } else {
          currentCutoutRef.current = next;
          paintSpotlightDom(next, radius, vp);
          glideRafRef.current = null;
        }
      };

      glideRafRef.current = window.requestAnimationFrame(tick);
    },
    [cancelGlide, paintSpotlightDom]
  );

  // Sync the SVG mask & ring right after the portal mounts or scanner closes
  useLayoutEffect(() => {
    if (!presence.shouldRender || demoScannerOpen) return;
    paintSpotlightDom(currentCutoutRef.current, currentRadiusRef.current, viewportRef.current);
  }, [demoScannerOpen, paintSpotlightDom, presence.shouldRender, activeStepIndex]);

  // Step transition measurement: wait cleanly for tab commit (2 rAFs), snap offscreen target, glide once
  useEffect(() => {
    if (!presence.shouldRender) {
      cancelGlide();
      currentCutoutRef.current = null;
      setTargetCutout(null);
      setCopiedDuringStep(false);
      setDemoScannerOpen(false);
      setCardReadyForGlide(false);
      return;
    }
    if (!isDemoActive || demoScannerOpen) return;

    const step = TOUR_STEPS[demoStep] ?? TOUR_STEPS[0];
    const radius = step.radius ?? 18;
    let cancelled = false;

    const runMeasure = (options: { animate: boolean; snapScroll: boolean; allowNull: boolean }) => {
      if (cancelled) return [];
      const vp = readViewportSize();
      viewportRef.current = vp;
      setViewport((prev) =>
        prev.width === vp.width && prev.height === vp.height ? prev : vp
      );
      const nextSafeInset = measureTopSafeInset(vp.width, vp.height);
      setTopSafeInset((prev) => (Math.abs(prev - nextSafeInset) > 1 ? nextSafeInset : prev));

      const target = getStepTargetConfig(step, vp.width);
      const nodes = findVisibleNodes(target.selectors, step.fallbackSelector);

      if (options.snapScroll && nodes.length > 0) {
        snapTargetsIntoView(nodes);
      }

      const rects = measureTargetNodes(nodes);
      const merged = unionSpotlightRects(rects);
      if (!merged) {
        if (options.allowNull) {
          setTargetCutout((prev) => (prev === null ? prev : null));
          applySpotlight(null, false, radius, vp);
        }
        return nodes;
      }

      const clamped = clampSpotlightRect(merged, vp.width, vp.height, target.padding);
      setTargetCutout((prev) => (rectsAlmostEqual(prev, clamped) ? prev : clamped));
      applySpotlight(clamped, options.animate, radius, vp);
      return nodes;
    };

    // Wait two frames so React commits any tab change and layout stabilizes before gliding
    const observeTargets = (nodes: HTMLElement[]) => {
      resizeObserverRef.current?.disconnect();
      if (typeof ResizeObserver === 'undefined' || nodes.length === 0) return;
      const observer = new ResizeObserver(() => {
        if (followRafRef.current !== null) return;
        followRafRef.current = window.requestAnimationFrame(() => {
          followRafRef.current = null;
          runMeasure({ animate: false, snapScroll: false, allowNull: false });
        });
      });
      nodes.forEach((node) => observer.observe(node));
      resizeObserverRef.current = observer;
    };

    syncRafRef.current = window.requestAnimationFrame(() => {
      syncRafRef.current = window.requestAnimationFrame(() => {
        if (cancelled) return;
        const nodes = runMeasure({ animate: true, snapScroll: true, allowNull: true });
        observeTargets(nodes);
        syncRafRef.current = window.requestAnimationFrame(() => {
          if (!cancelled) {
            setCardReadyForGlide(true);
          }
        });
      });
    });

    // Throttled live snap on manual scroll or viewport resize (never restarts a glide timer)
    const scheduleImmediateSnap = (event?: Event) => {
      if (
        event?.type === 'scroll' &&
        event.target instanceof Node &&
        cardRef.current?.contains(event.target)
      ) {
        return;
      }
      if (followRafRef.current !== null) return;
      followRafRef.current = window.requestAnimationFrame(() => {
        followRafRef.current = null;
        runMeasure({ animate: false, snapScroll: false, allowNull: false });
      });
    };

    window.addEventListener('resize', scheduleImmediateSnap, { passive: true });
    window.addEventListener('orientationchange', scheduleImmediateSnap, { passive: true });
    window.addEventListener('scroll', scheduleImmediateSnap, { passive: true, capture: true });
    window.visualViewport?.addEventListener('resize', scheduleImmediateSnap);
    window.visualViewport?.addEventListener('scroll', scheduleImmediateSnap);

    return () => {
      cancelled = true;
      cancelGlide();
      if (syncRafRef.current !== null) {
        window.cancelAnimationFrame(syncRafRef.current);
        syncRafRef.current = null;
      }
      if (followRafRef.current !== null) {
        window.cancelAnimationFrame(followRafRef.current);
        followRafRef.current = null;
      }
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
      window.removeEventListener('resize', scheduleImmediateSnap);
      window.removeEventListener('orientationchange', scheduleImmediateSnap);
      window.removeEventListener('scroll', scheduleImmediateSnap, true);
      window.visualViewport?.removeEventListener('resize', scheduleImmediateSnap);
      window.visualViewport?.removeEventListener('scroll', scheduleImmediateSnap);
    };
  }, [applySpotlight, cancelGlide, demoScannerOpen, demoStep, isDemoActive, presence.shouldRender]);

  // Track copy button click on Step 3 (index 2)
  useEffect(() => {
    if (!isDemoActive || demoStep !== 2) {
      setCopiedDuringStep(false);
      return;
    }
    const onDocClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-tour="copy-restock-btn"]')) {
        setCopiedDuringStep(true);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [isDemoActive, demoStep]);

  // Keep card height synced for accurate edge clamping when prose or inline feedback changes
  useLayoutEffect(() => {
    if (!isDemoActive || !cardRef.current || demoScannerOpen) return;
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
  }, [demoScannerOpen, demoStep, isDemoActive, copiedDuringStep, viewport.width, viewport.height]);

  const goToStep = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIndex));
      if (clamped === demoStep) return;
      setDemoScannerOpen(false);
      setDemoStep(clamped);
      setActiveTab(TOUR_STEPS[clamped].tab);
    },
    [demoStep, setActiveTab, setDemoStep]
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

  const initialMaskPath = buildSpotlightSvgPath(
    viewport.width,
    viewport.height,
    currentCutoutRef.current ?? targetCutout,
    cutoutRadius
  );

  const activeTarget = getStepTargetConfig(current, viewport.width);

  const placement = computeCardPlacement({
    cutout: targetCutout,
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
    cardHeight,
    maxCardWidth: 400,
    topSafeInset,
    preferSide: activeTarget.preferSide,
  });

  const ringInitial = currentCutoutRef.current ?? targetCutout;

  const tourOverlay = !demoScannerOpen ? (
    <div
      className="fixed inset-0 z-[65] pointer-events-none"
      aria-live="polite"
    >
      {/* Full-viewport scrim driven directly via SVG path ref during step glides */}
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
          ref={svgPathRef}
          d={initialMaskPath}
          fillRule="evenodd"
          fill="rgba(18, 29, 52, 0.60)"
          style={{ pointerEvents: presence.isClosing ? 'none' : 'auto' }}
        />
      </svg>

      {/* Spotlight highlight ring driven directly via DOM ref */}
      {!presence.isClosing && (
        <div
          ref={ringRef}
          aria-hidden="true"
          className="fixed top-0 left-0 z-[66] pointer-events-none demo-spotlight-ring transition-opacity duration-150 ease-out"
          style={{
            opacity: ringInitial ? 1 : 0,
            transform: ringInitial
              ? `translate3d(${ringInitial.left}px, ${ringInitial.top}px, 0)`
              : 'translate3d(-9999px, -9999px, 0)',
            width: ringInitial ? `${ringInitial.width}px` : '0px',
            height: ringInitial ? `${ringInitial.height}px` : '0px',
            borderRadius: `${cutoutRadius}px`,
          }}
        />
      )}

      {/* Persistent tour card positioned via GPU-composited translate3d */}
      <div
        ref={cardRef}
        role="dialog"
        aria-label="Demo guide"
        className={`fixed top-0 left-0 z-[67] tour-card-shell ${
          presence.isClosing
            ? 'pointer-events-none animate-tour-card-exit'
            : 'pointer-events-auto animate-tour-card-pop'
        }`}
        style={{
          width: `${placement.width}px`,
          transform: `translate3d(${placement.left}px, ${placement.top}px, 0)`,
          transitionProperty: cardReadyForGlide ? 'transform' : 'none',
          transitionDuration: `${MOTION_DURATIONS.tourCardMove}ms`,
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {placement.arrowDirection === 'up' && (
          <svg
            aria-hidden="true"
            width="28"
            height="18"
            viewBox="0 0 30 20"
            className="absolute -top-[16px] demo-arrow-up z-10 pointer-events-none drop-shadow-md"
            style={{ left: `${placement.arrowOffset - 14}px` }}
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
            width="28"
            height="18"
            viewBox="0 0 30 20"
            className="absolute -bottom-[16px] demo-arrow-down z-10 pointer-events-none drop-shadow-md"
            style={{ left: `${placement.arrowOffset - 14}px` }}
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
            width="18"
            height="28"
            viewBox="0 0 20 30"
            className="absolute -left-[16px] demo-arrow-left z-10 pointer-events-none drop-shadow-md"
            style={{ top: `${placement.arrowOffset - 14}px` }}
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
            width="18"
            height="28"
            viewBox="0 0 20 30"
            className="absolute -right-[16px] demo-arrow-right z-10 pointer-events-none drop-shadow-md"
            style={{ top: `${placement.arrowOffset - 14}px` }}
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
          className="relative rounded-2xl border-2 p-4 xshort:p-3 shadow-2xl space-y-3 xshort:space-y-2 max-h-[calc(100dvh-24px)] overflow-y-auto overscroll-contain"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-primary)',
            boxShadow: '0 18px 40px rgba(18, 29, 52, 0.28)',
          }}
        >
          {/* Top header: quiet unboxed step metadata + close control */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div
                className="flex items-center gap-1.5 text-[13px] font-semibold tabular-nums whitespace-nowrap"
                style={{ color: 'var(--accent-secondary)' }}
              >
                <span>
                  Step {activeStepIndex + 1} of {TOUR_STEPS.length}
                </span>
                <span aria-hidden="true" style={{ color: 'var(--border-hairline)' }}>
                  ·
                </span>
                <span style={{ color: 'var(--text-muted)' }}>{current.phase}</span>
              </div>
              <div
                key={`title-${activeStepIndex}`}
                className="animate-tour-copy-reveal"
              >
                <h2
                  className="type-heading xshort:text-[16px] font-extrabold mt-0.5 leading-snug"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {current.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => endDemo(false)}
              aria-label="Close demo"
              className="min-w-[40px] min-h-[40px] xshort:min-w-[36px] xshort:min-h-[36px] -mt-1.5 -mr-1.5 flex items-center justify-center rounded-xl hover:bg-[#F0E6CE] clinic-transition-press clinic-icon-close cursor-pointer shrink-0"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-5 h-5 icon-x" />
            </button>
          </div>

          {/* Step copy block (subtle reveal on step switch without remounting card shell) */}
          <div
            key={`body-${activeStepIndex}`}
            className="space-y-2.5 xshort:space-y-1.5 animate-tour-copy-reveal"
          >
            <p
              className="text-[15px] leading-[1.55] xshort:text-[13.5px] xshort:leading-snug"
              style={{ color: 'var(--text-muted)' }}
            >
              {current.body}
            </p>

            <div
              className="px-3 py-2 xshort:px-2.5 xshort:py-1.5 rounded-xl border text-[13.5px] xshort:text-[12.5px] leading-snug"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="font-bold">Clinic tip:</span>{' '}
              <span style={{ color: 'var(--text-muted)' }}>{current.tip}</span>
            </div>

            {activeStepIndex === 2 && copiedDuringStep && (
              <div
                className="px-3 py-2 xshort:py-1.5 rounded-xl type-sm font-semibold flex items-center gap-2 animate-tour-check-pop"
                style={{
                  backgroundColor: 'var(--status-ok-tint)',
                  color: 'var(--status-ok)',
                }}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>Copied! Ready to paste in Viber or Messenger.</span>
              </div>
            )}

            {activeStepIndex === 3 && (
              <button
                type="button"
                onClick={() => setDemoScannerOpen(true)}
                className="w-full min-h-[44px] xshort:min-h-[38px] px-4 rounded-xl border font-semibold type-sm flex items-center justify-center gap-2 clinic-transition-press cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--status-low-tint)',
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--text-primary)',
                }}
              >
                <BarcodeScanIcon className="w-4 h-4 shrink-0" />
                <span>Try scanner now</span>
              </button>
            )}
          </div>

          {/* Clickable step dots for direct step navigation */}
          <div
            className="flex items-center justify-center gap-0.5 pt-0.5"
            role="group"
            aria-label="Jump to demo step"
          >
            {TOUR_STEPS.map((step, idx) => {
              const isCurrent = idx === activeStepIndex;
              const isDone = idx < activeStepIndex;
              return (
                <button
                  key={step.title}
                  type="button"
                  onClick={() => goToStep(idx)}
                  aria-label={`Step ${idx + 1}: ${step.title}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  title={`Step ${idx + 1}: ${step.title}`}
                  className="min-w-[28px] min-h-[32px] xshort:min-h-[26px] flex items-center justify-center rounded-lg cursor-pointer hover:bg-[#F0E6CE]/70 transition-colors duration-150"
                >
                  <span
                    className="h-2 rounded-full tour-dot-transition block"
                    style={{
                      width: isCurrent ? '20px' : '8px',
                      backgroundColor: isCurrent
                        ? 'var(--accent-primary)'
                        : isDone
                          ? 'var(--accent-secondary)'
                          : 'var(--border-hairline)',
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Footer controls */}
          <div
            className="flex items-center justify-between gap-2 pt-1.5 border-t"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <button
              type="button"
              onClick={() => endDemo(false)}
              className="min-h-[44px] xshort:min-h-[38px] px-2.5 type-sm font-semibold clinic-transition-press cursor-pointer whitespace-nowrap shrink-0"
              style={{ color: 'var(--text-muted)' }}
            >
              Skip
            </button>

            <div className="flex items-center gap-2 shrink-0">
              {!isFirst && (
                <button
                  type="button"
                  onClick={() => goToStep(activeStepIndex - 1)}
                  className="min-h-[44px] xshort:min-h-[38px] px-3.5 rounded-xl border type-sm font-semibold flex items-center gap-1 clinic-transition-press cursor-pointer whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span>Back</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isLast) {
                    endDemo(true);
                  } else {
                    goToStep(activeStepIndex + 1);
                  }
                }}
                className="min-h-[44px] xshort:min-h-[38px] px-4 rounded-xl type-sm font-semibold flex items-center gap-1 clinic-cta cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--text-primary)',
                }}
              >
                <span>{isLast ? 'Done' : 'Next'}</span>
                {!isLast && <ChevronRight className="w-4 h-4 shrink-0" />}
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
