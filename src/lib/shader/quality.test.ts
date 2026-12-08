import { describe, expect, it } from "vitest";
import {
  MAX_DPR,
  MAX_PIXELS,
  backingSize,
  cappedDpr,
  easeToward,
  shouldRun,
} from "./quality";

describe("cappedDpr", () => {
  it("caps high ratios", () => {
    expect(cappedDpr(3)).toBe(MAX_DPR);
    expect(cappedDpr(2)).toBe(MAX_DPR);
  });
  it("passes through ratios at or below the cap, and floors at 1", () => {
    expect(cappedDpr(1.5)).toBe(1.5);
    expect(cappedDpr(1.25)).toBe(1.25);
    expect(cappedDpr(1)).toBe(1);
    expect(cappedDpr(0.5)).toBe(1);
  });
  it("treats junk as 1", () => {
    expect(cappedDpr(NaN)).toBe(1);
    expect(cappedDpr(Infinity)).toBe(1);
  });
});

describe("backingSize", () => {
  it("uses the capped ratio, not the device ratio", () => {
    // scale 1 isolates the DPR cap: a 3x screen still gets 1.5x pixels
    expect(backingSize(800, 400, 3, 1)).toEqual({ width: 1200, height: 600 });
  });
  it("renders below CSS size by default (RENDER_SCALE)", () => {
    expect(backingSize(1000, 500, 1)).toEqual({ width: 600, height: 300 });
    expect(backingSize(1000, 500, 3)).toEqual({ width: 900, height: 450 });
  });
  it("shrinks very large screens to the pixel budget", () => {
    const { width, height } = backingSize(3840, 2160, 2);
    expect(width * height).toBeLessThanOrEqual(MAX_PIXELS * 1.001);
  });
  it("never returns zero", () => {
    expect(backingSize(0, 0, 1)).toEqual({ width: 1, height: 1 });
  });
});

describe("shouldRun", () => {
  const base = { reducedMotion: false, tabHidden: false, onScreen: true };
  it("runs only when all three conditions allow", () => {
    expect(shouldRun(base)).toBe(true);
    expect(shouldRun({ ...base, reducedMotion: true })).toBe(false);
    expect(shouldRun({ ...base, tabHidden: true })).toBe(false);
    expect(shouldRun({ ...base, onScreen: false })).toBe(false);
  });
});

describe("easeToward", () => {
  it("covers half the distance after one half-life", () => {
    expect(easeToward(0, 1, 0.25, 0.25)).toBeCloseTo(0.5);
  });
  it("does not move with dt 0 (or negative)", () => {
    expect(easeToward(0.2, 1, 0)).toBe(0.2);
    expect(easeToward(0.2, 1, -1)).toBe(0.2);
  });
  it("is frame-rate independent", () => {
    const one = easeToward(0, 1, 0.1);
    const two = easeToward(easeToward(0, 1, 0.05), 1, 0.05);
    expect(two).toBeCloseTo(one);
  });
});
