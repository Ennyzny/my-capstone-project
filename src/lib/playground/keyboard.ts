/** Pure keyboard logic for the playground components (no React, no DOM). */

/**
 * Roving-tabindex navigation for a horizontal tablist (W3C APG "Tabs" pattern).
 * Returns the index that should receive focus, or null if the key is not a
 * navigation key (so the caller must not call preventDefault).
 */
export function nextTabIndex(
  key: string,
  current: number,
  count: number,
): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowRight":
      return (current + 1) % count;
    case "ArrowLeft":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/**
 * Focus trap for a modal dialog. Given the index of the focused element among
 * the dialog's focusable elements (-1 when focus is on the dialog itself or
 * outside it), returns the index to move focus to, or null when the browser's
 * default Tab behaviour is fine.
 */
export function trapFocusTarget(
  current: number,
  count: number,
  shiftKey: boolean,
): number | null {
  if (count <= 0) return null;
  const last = count - 1;
  if (shiftKey) {
    // Shift+Tab from the first element, the dialog itself, or outside: wrap to last.
    return current <= 0 ? last : null;
  }
  // Tab from the last element or from outside: wrap to first.
  return current === last || current === -1 ? 0 : null;
}
