export type ViewportProfile =
  | 'portrait-phone'
  | 'landscape-phone'
  | 'tablet-portrait'
  | 'wide-desktop';

export interface SpotlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CardPlacement {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  arrowDirection: 'up' | 'down' | 'left' | 'right' | 'none';
  arrowOffset: number;
  profile: ViewportProfile;
}

const DEFAULT_PADDING = 8;
const VIEWPORT_MARGIN = 12;
const CARD_GAP = 22;
const COMPACT_CARD_GAP = 16;
const ARROW_SAFE_INSET = 32;

export function resolveViewportProfile(
  viewportWidth: number,
  viewportHeight: number
): ViewportProfile {
  if (viewportHeight <= 540 && (viewportWidth > viewportHeight || viewportWidth >= 500)) {
    return 'landscape-phone';
  }
  if (viewportWidth >= 900) {
    return 'wide-desktop';
  }
  if (viewportWidth >= 640) {
    return 'tablet-portrait';
  }
  return 'portrait-phone';
}

export function clampSpotlightRect(
  rect: SpotlightRect,
  viewportWidth: number,
  viewportHeight: number,
  padding: number = DEFAULT_PADDING
): SpotlightRect {
  const rawLeft = rect.left - padding;
  const rawTop = rect.top - padding;
  const rawRight = rect.left + rect.width + padding;
  const rawBottom = rect.top + rect.height + padding;

  const left = Math.max(4, Math.min(viewportWidth - 4, rawLeft));
  const top = Math.max(4, Math.min(viewportHeight - 4, rawTop));
  const right = Math.max(left + 20, Math.min(viewportWidth - 4, rawRight));
  const bottom = Math.max(top + 20, Math.min(viewportHeight - 4, rawBottom));

  return {
    left: Math.round(left),
    top: Math.round(top),
    width: Math.round(right - left),
    height: Math.round(bottom - top),
  };
}

export function unionSpotlightRects(rects: SpotlightRect[]): SpotlightRect | null {
  const valid = rects.filter((r) => r.width > 0 && r.height > 0);
  if (valid.length === 0) return null;

  const minLeft = Math.min(...valid.map((r) => r.left));
  const minTop = Math.min(...valid.map((r) => r.top));
  const maxRight = Math.max(...valid.map((r) => r.left + r.width));
  const maxBottom = Math.max(...valid.map((r) => r.top + r.height));

  return {
    left: minLeft,
    top: minTop,
    width: maxRight - minLeft,
    height: maxBottom - minTop,
  };
}

/**
 * Computes the straight-line center-to-center travel distance between two spotlight rects.
 */
export function spotlightDistance(a: SpotlightRect, b: SpotlightRect): number {
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  const bx = b.left + b.width / 2;
  const by = b.top + b.height / 2;
  return Math.hypot(bx - ax, by - ay);
}

/**
 * Builds an SVG even-odd mask path covering the viewport with a rounded-rect cutout.
 */
export function buildSpotlightSvgPath(
  viewportWidth: number,
  viewportHeight: number,
  cutout: SpotlightRect | null,
  radius: number = 18
): string {
  const outer = `M0,0 H${viewportWidth} V${viewportHeight} H0 Z`;
  if (!cutout || cutout.width <= 0 || cutout.height <= 0) {
    return outer;
  }

  const r = Math.min(radius, cutout.width / 2, cutout.height / 2);
  const x = cutout.left;
  const y = cutout.top;
  const w = cutout.width;
  const h = cutout.height;

  const inner = [
    `M${x + r},${y}`,
    `H${x + w - r}`,
    `A${r},${r} 0 0 1 ${x + w},${y + r}`,
    `V${y + h - r}`,
    `A${r},${r} 0 0 1 ${x + w - r},${y + h}`,
    `H${x + r}`,
    `A${r},${r} 0 0 1 ${x},${y + h - r}`,
    `V${y + r}`,
    `A${r},${r} 0 0 1 ${x + r},${y}`,
    'Z',
  ].join(' ');

  return `${outer} ${inner}`;
}

export function computeCardPlacement(params: {
  cutout: SpotlightRect | null;
  viewportWidth: number;
  viewportHeight: number;
  cardHeight: number;
  maxCardWidth?: number;
  topSafeInset?: number;
  bottomSafeInset?: number;
  viewportProfile?: ViewportProfile;
  preferSide?: 'auto' | 'right' | 'left' | 'above' | 'below';
}): CardPlacement {
  const {
    cutout,
    viewportWidth,
    viewportHeight,
    cardHeight,
    maxCardWidth = 420,
    topSafeInset = VIEWPORT_MARGIN,
    bottomSafeInset = VIEWPORT_MARGIN,
    preferSide = 'auto',
  } = params;

  const profile =
    params.viewportProfile ?? resolveViewportProfile(viewportWidth, viewportHeight);
  const isLandscapePhone = profile === 'landscape-phone';
  const isWideDesktop = profile === 'wide-desktop';
  const isTabletPortrait = profile === 'tablet-portrait';
  const isSidePreferred = isWideDesktop || isLandscapePhone;

  const margin = isLandscapePhone ? 10 : VIEWPORT_MARGIN;
  const gap = isLandscapePhone ? COMPACT_CARD_GAP : CARD_GAP;

  const safeBottom = Math.max(margin, bottomSafeInset);
  const safeTop = Math.max(margin, topSafeInset);
  const maxHeight = Math.max(180, Math.round(viewportHeight - safeTop - safeBottom));

  const effectiveMaxTop = Math.max(
    margin,
    viewportHeight - cardHeight - safeBottom
  );
  const minTop = Math.min(safeTop, effectiveMaxTop);

  const profileWidthCap = isLandscapePhone
    ? 320
    : isTabletPortrait
      ? 380
      : isWideDesktop
        ? maxCardWidth
        : Math.min(maxCardWidth, 380);
  const effectiveMaxWidth = Math.min(maxCardWidth, profileWidthCap);
  const width = Math.max(
    240,
    Math.min(effectiveMaxWidth, viewportWidth - margin * 2)
  );

  if (!cutout) {
    return {
      left: Math.round((viewportWidth - width) / 2),
      top: Math.max(
        minTop,
        Math.min(
          effectiveMaxTop,
          Math.round(viewportHeight - cardHeight - safeBottom - (isLandscapePhone ? 12 : 48))
        )
      ),
      width: Math.round(width),
      maxHeight,
      arrowDirection: 'none',
      arrowOffset: 0,
      profile,
    };
  }

  const spaceBelow = viewportHeight - (cutout.top + cutout.height) - safeBottom;
  const spaceAbove = cutout.top - minTop;
  const spaceRight = viewportWidth - (cutout.left + cutout.width) - margin;
  const spaceLeft = cutout.left - margin;

  const clampLeft = (value: number) =>
    Math.max(margin, Math.min(viewportWidth - width - margin, value));
  const clampTop = (value: number) =>
    Math.max(minTop, Math.min(effectiveMaxTop, value));

  const targetCenterX = cutout.left + cutout.width / 2;
  const targetCenterY = cutout.top + cutout.height / 2;

  const placeBelow = (): CardPlacement => {
    const left = Math.round(clampLeft(targetCenterX - width / 2));
    const top = Math.round(clampTop(cutout.top + cutout.height + gap));
    const arrowOffset = Math.round(
      Math.max(ARROW_SAFE_INSET, Math.min(width - ARROW_SAFE_INSET, targetCenterX - left))
    );
    return {
      left,
      top,
      width: Math.round(width),
      maxHeight,
      arrowDirection: 'up',
      arrowOffset,
      profile,
    };
  };

  const placeAbove = (): CardPlacement => {
    const left = Math.round(clampLeft(targetCenterX - width / 2));
    const top = Math.round(clampTop(cutout.top - cardHeight - gap));
    const arrowOffset = Math.round(
      Math.max(ARROW_SAFE_INSET, Math.min(width - ARROW_SAFE_INSET, targetCenterX - left))
    );
    return {
      left,
      top,
      width: Math.round(width),
      maxHeight,
      arrowDirection: 'down',
      arrowOffset,
      profile,
    };
  };

  const placeRight = (): CardPlacement => {
    const left = Math.round(clampLeft(cutout.left + cutout.width + gap));
    const top = Math.round(clampTop(targetCenterY - cardHeight / 2));
    const arrowOffset = Math.round(
      Math.max(ARROW_SAFE_INSET, Math.min(cardHeight - ARROW_SAFE_INSET, targetCenterY - top))
    );
    return {
      left,
      top,
      width: Math.round(width),
      maxHeight,
      arrowDirection: 'left',
      arrowOffset,
      profile,
    };
  };

  const placeLeft = (): CardPlacement => {
    const left = Math.round(clampLeft(cutout.left - width - gap));
    const top = Math.round(clampTop(targetCenterY - cardHeight / 2));
    const arrowOffset = Math.round(
      Math.max(ARROW_SAFE_INSET, Math.min(cardHeight - ARROW_SAFE_INSET, targetCenterY - top))
    );
    return {
      left,
      top,
      width: Math.round(width),
      maxHeight,
      arrowDirection: 'right',
      arrowOffset,
      profile,
    };
  };

  // Honor explicit step preference first when space comfortably allows it
  if (preferSide === 'right' && spaceRight >= width + gap) return placeRight();
  if (preferSide === 'left' && spaceLeft >= width + gap) return placeLeft();
  if (preferSide === 'above' && spaceAbove >= cardHeight + gap) return placeAbove();
  if (preferSide === 'below' && spaceBelow >= cardHeight + gap) return placeBelow();

  // Landscape phones and wide tablet/desktop layouts prefer side-panel placement
  if (isSidePreferred && spaceRight >= width + gap) return placeRight();
  if (isSidePreferred && spaceLeft >= width + gap) return placeLeft();

  // Portrait phones and tablet portraits prefer vertical placement opposite the target
  if (spaceBelow >= cardHeight + gap) return placeBelow();
  if (spaceAbove >= cardHeight + gap) return placeAbove();
  if (spaceRight >= width + gap) return placeRight();
  if (spaceLeft >= width + gap) return placeLeft();

  // Tight fallback: on landscape phones dock horizontally opposite the target
  if (isLandscapePhone) {
    const dockRight = targetCenterX < viewportWidth / 2;
    return {
      left: dockRight
        ? Math.round(viewportWidth - width - margin)
        : margin,
      top: Math.round(clampTop(targetCenterY - cardHeight / 2)),
      width: Math.round(width),
      maxHeight,
      arrowDirection: 'none',
      arrowOffset: 0,
      profile,
    };
  }

  // Portrait fallback: dock near the opposite vertical half strictly inside safe insets
  const dockAtTop = targetCenterY > viewportHeight / 2;
  return {
    left: Math.round(clampLeft(targetCenterX - width / 2)),
    top: dockAtTop
      ? Math.round(minTop)
      : Math.round(effectiveMaxTop),
    width: Math.round(width),
    maxHeight,
    arrowDirection: 'none',
    arrowOffset: 0,
    profile,
  };
}
