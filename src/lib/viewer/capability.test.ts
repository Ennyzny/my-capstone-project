import { describe, expect, it } from "vitest";
import { decideMode, type Signals } from "./capability";

const base: Signals = {
  prefersReducedMotion: false,
  saveData: false,
  deviceMemory: 8,
  effectiveType: "4g",
  hasWebGL: true,
};

describe("decideMode", () => {
  it("renders 3D on a capable device", () => {
    expect(decideMode(base)).toEqual({ mode: "3d" });
  });
  it("renders 3D when optional signals are unsupported", () => {
    expect(decideMode({ ...base, deviceMemory: undefined, effectiveType: undefined })).toEqual({ mode: "3d" });
  });
  it("falls back without WebGL, even with everything else fine", () => {
    expect(decideMode({ ...base, hasWebGL: false })).toEqual({ mode: "static", reason: "no-webgl" });
  });
  it("falls back for reduced motion", () => {
    expect(decideMode({ ...base, prefersReducedMotion: true })).toEqual({ mode: "static", reason: "reduced-motion" });
  });
  it.each([
    { saveData: true },
    { deviceMemory: 2 },
    { deviceMemory: 0.5 },
    { effectiveType: "2g" },
    { effectiveType: "slow-2g" },
  ])("falls back on low power %j", (over) => {
    expect(decideMode({ ...base, ...over })).toEqual({ mode: "static", reason: "low-power" });
  });
  it("does not treat 4 GB or 3g as low power", () => {
    expect(decideMode({ ...base, deviceMemory: 4, effectiveType: "3g" })).toEqual({ mode: "3d" });
  });
});
