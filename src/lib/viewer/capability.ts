/** The browser signals that decide whether to start WebGL automatically. */
export type Signals = {
  prefersReducedMotion: boolean;
  saveData: boolean;
  /** navigator.deviceMemory in GB, undefined where unsupported. */
  deviceMemory: number | undefined;
  /** navigator.connection.effectiveType, undefined where unsupported. */
  effectiveType: string | undefined;
  hasWebGL: boolean;
};

export type Decision =
  | { mode: "3d" }
  | { mode: "static"; reason: "no-webgl" | "reduced-motion" | "low-power" };

/**
 * Pure decision: render the 3D scene, or a static poster that the visitor can
 * still opt out of. No WebGL is a hard stop. The rest are soft: the visitor can
 * start the scene anyway.
 */
export function decideMode(s: Signals): Decision {
  if (!s.hasWebGL) return { mode: "static", reason: "no-webgl" };
  if (s.prefersReducedMotion) return { mode: "static", reason: "reduced-motion" };
  const slowNetwork =
    s.effectiveType === "slow-2g" || s.effectiveType === "2g";
  const lowMemory = s.deviceMemory !== undefined && s.deviceMemory <= 2;
  if (s.saveData || slowNetwork || lowMemory) {
    return { mode: "static", reason: "low-power" };
  }
  return { mode: "3d" };
}
