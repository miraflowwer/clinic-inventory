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
  arrowDirection: 'up' | 'down' | 'left' | 'right' | 'none';
  arrowOffset: number;
}

const DEFAULT_PADDING = 8;
const VIEWPORT_MARGIN = 12;
const CARD_GAP = 22;
const ARROW_SAFE_INSET = 32;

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
  preferSide?: 'auto' | 'right' | 'left' | 'above' | 'below';
}): CardPlacement {
  const {
    cutout,
    viewportWidth,
    viewportHeight,
    cardHeight,
    maxCardWidth = 420,
    topSafeInset = VIEWPORT_MARGIN,
    preferSide = 'auto',
  } = params;

  const isWideShort = viewportHeight <= 520 && viewportWidth >= 560;
  const effectiveMaxTop = Math.max(
    VIEWPORT_MARGIN,
    viewportHeight - cardHeight - VIEWPORT_MARGIN
  );
  const minTop = Math.min(Math.max(VIEWPORT_MARGIN, topSafeInset), effectiveMaxTop);

  const effectiveMaxWidth = isWideShort ? Math.min(maxCardWidth, 310) : maxCardWidth;
  const width = Math.max(
    240,
    Math.min(effectiveMaxWidth, viewportWidth - VIEWPORT_MARGIN * 2)
  );

  if (!cutout) {
    return {
      left: Math.round((viewportWidth - width) / 2),
      top: Math.max(
        minTop,
        Math.min(effectiveMaxTop, Math.round(viewportHeight - cardHeight - 96))
      ),
      width: Math.round(width),
      arrowDirection: 'none',
      arrowOffset: 0,
    };
  }

  const spaceBelow = viewportHeight - (cutout.top + cutout.height) - VIEWPORT_MARGIN;
  const spaceAbove = cutout.top - minTop;
  const spaceRight = viewportWidth - (cutout.left + cutout.width) - VIEWPORT_MARGIN;
  const spaceLeft = cutout.left - VIEWPORT_MARGIN;

  const clampLeft = (value: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(viewportWidth - width - VIEWPORT_MARGIN, value));
  const clampTop = (value: number) =>
    Math.max(minTop, Math.min(effectiveMaxTop, value));

  const targetCenterX = cutout.left + cutout.width / 2;
  const targetCenterY = cutout.top + cutout.height / 2;

  const placeBelow = (): CardPlacement => {
    const left = Math.round(clampLeft(targetCenterX - width / 2));
    const top = Math.round(clampTop(cutout.top + cutout.height + CARD_GAP));
    const arrowOffset = Math.round(
      Math.max(ARROW_SAFE_INSET, Math.min(width - ARROW_SAFE_INSET, targetCenterX - left))
    );
    return { left, top, width: Math.round(width), arrowDirection: 'up', arrowOffset };
  };

  const placeAbove = (): CardPlacement => {
    const left = Math.round(clampLeft(targetCenterX - width / 2));
    const top = Math.round(clampTop(cutout.top - cardHeight - CARD_GAP));
    const arrowOffset = Math.round(
      Math.max(ARROW_SAFE_INSET, Math.min(width - ARROW_SAFE_INSET, targetCenterX - left))
    );
    return { left, top, width: Math.round(width), arrowDirection: 'down', arrowOffset };
  };

  const placeRight = (): CardPlacement => {
    const left = Math.round(clampLeft(cutout.left + cutout.width + CARD_GAP));
    const top = Math.round(clampTop(targetCenterY - cardHeight / 2));
    const arrowOffset = Math.round(
      Math.max(ARROW_SAFE_INSET, Math.min(cardHeight - ARROW_SAFE_INSET, targetCenterY - top))
    );
    return { left, top, width: Math.round(width), arrowDirection: 'left', arrowOffset };
  };

  const placeLeft = (): CardPlacement => {
    const left = Math.round(clampLeft(cutout.left - width - CARD_GAP));
    const top = Math.round(clampTop(targetCenterY - cardHeight / 2));
    const arrowOffset = Math.round(
      Math.max(ARROW_SAFE_INSET, Math.min(cardHeight - ARROW_SAFE_INSET, targetCenterY - top))
    );
    return { left, top, width: Math.round(width), arrowDirection: 'right', arrowOffset };
  };

  const isWide = viewportWidth >= 900 || isWideShort;

  if (preferSide === 'right' && spaceRight >= width + CARD_GAP) return placeRight();
  if (preferSide === 'left' && spaceLeft >= width + CARD_GAP) return placeLeft();
  if (preferSide === 'above' && spaceAbove >= cardHeight + CARD_GAP) return placeAbove();
  if (preferSide === 'below' && spaceBelow >= cardHeight + CARD_GAP) return placeBelow();

  if (isWide && spaceRight >= width + CARD_GAP) return placeRight();
  if (isWide && spaceLeft >= width + CARD_GAP) return placeLeft();
  if (spaceBelow >= cardHeight + CARD_GAP) return placeBelow();
  if (spaceAbove >= cardHeight + CARD_GAP) return placeAbove();
  if (spaceRight >= width + CARD_GAP) return placeRight();
  if (spaceLeft >= width + CARD_GAP) return placeLeft();

  // Tight fallback: on landscape phones prefer docking horizontally opposite the target
  if (isWideShort) {
    const dockRight = targetCenterX < viewportWidth / 2;
    return {
      left: dockRight
        ? Math.round(viewportWidth - width - VIEWPORT_MARGIN)
        : VIEWPORT_MARGIN,
      top: Math.round(clampTop(targetCenterY - cardHeight / 2)),
      width: Math.round(width),
      arrowDirection: 'none',
      arrowOffset: 0,
    };
  }

  // Portrait fallback: dock near the opposite vertical half so the highlight remains visible
  const dockAtTop = targetCenterY > viewportHeight / 2;
  return {
    left: Math.round(clampLeft(targetCenterX - width / 2)),
    top: dockAtTop
      ? Math.round(minTop)
      : Math.round(effectiveMaxTop),
    width: Math.round(width),
    arrowDirection: 'none',
    arrowOffset: 0,
  };
}
