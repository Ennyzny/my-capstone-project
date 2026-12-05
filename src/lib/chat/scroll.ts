/** How close to the bottom (px) still counts as "at the bottom". */
export const BOTTOM_THRESHOLD_PX = 48;

export type ScrollMetrics = {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
};

export function isNearBottom(
  { scrollTop, scrollHeight, clientHeight }: ScrollMetrics,
  threshold = BOTTOM_THRESHOLD_PX,
): boolean {
  return scrollHeight - scrollTop - clientHeight <= threshold;
}

/**
 * Decides the new "pinned to bottom" state after a scroll event.
 *
 * Content growing (streaming) fires scroll events too, but never moves
 * `scrollTop` up, so the pin is released only when `scrollTop` went UP
 * (the user scrolled away) and re-engaged only when they are back near the
 * bottom. This is what stops a token that lands a frame before our own
 * auto-scroll from being mistaken for the user scrolling up.
 */
export function nextPinned(
  pinned: boolean,
  previousScrollTop: number,
  metrics: ScrollMetrics,
): boolean {
  if (isNearBottom(metrics)) return true;
  if (metrics.scrollTop < previousScrollTop) return false;
  return pinned;
}
