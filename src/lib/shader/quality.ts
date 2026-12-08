/** Never render above this device-pixel-ratio: a fullscreen shader runs per pixel. */
export const MAX_DPR = 1.5;
/**
 * The picture is soft smoke, so it is drawn at a fraction of the CSS size and
 * stretched by the browser. Cost is per pixel: 0.6 means ~2.8x fewer pixels.
 */
export const RENDER_SCALE = 0.6;
/** Hard ceiling on drawing-buffer pixels. */
export const MAX_PIXELS = 1_000_000;

/** Clamp a devicePixelRatio to [1, MAX_DPR]; junk values count as 1. */
export function cappedDpr(dpr: number, max: number = MAX_DPR): number {
  if (!Number.isFinite(dpr) || dpr < 1) return 1;
  return Math.min(dpr, max);
}

/** Drawing-buffer size for a CSS box: DPR capped, scaled down, then held to MAX_PIXELS. */
export function backingSize(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  scale: number = RENDER_SCALE,
) {
  let ratio = cappedDpr(dpr) * scale;
  const pixels = cssWidth * cssHeight * ratio * ratio;
  if (pixels > MAX_PIXELS) ratio *= Math.sqrt(MAX_PIXELS / pixels);
  return {
    width: Math.max(1, Math.round(cssWidth * ratio)),
    height: Math.max(1, Math.round(cssHeight * ratio)),
  };
}

/** The loop runs only when motion is allowed, the tab is visible and the hero is on screen. */
export function shouldRun(s: {
  reducedMotion: boolean;
  tabHidden: boolean;
  onScreen: boolean;
}): boolean {
  return !s.reducedMotion && !s.tabHidden && s.onScreen;
}

/**
 * Frame-rate independent smoothing: after `halfLife` seconds the value has
 * covered half the remaining distance to `target`, whatever the frame rate.
 */
export function easeToward(
  current: number,
  target: number,
  dtSeconds: number,
  halfLife = 0.25,
): number {
  const k = 1 - Math.pow(0.5, Math.max(0, dtSeconds) / halfLife);
  return current + (target - current) * k;
}
