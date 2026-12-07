import { describe, expect, it } from "vitest";
import { computeFit } from "./fit";

describe("computeFit", () => {
  it("scales the largest side to the target and centres the box", () => {
    const f = computeFit([0, 0, 0], [4, 2, 1], 2);
    expect(f.scale).toBe(0.5);
    expect(f.offset).toEqual([-2, -1, -0.5]);
    expect(f.floorY).toBeCloseTo(-0.5);
  });

  it("scales small models up", () => {
    expect(computeFit([-0.05, -0.05, -0.05], [0.05, 0.05, 0.05], 2).scale).toBe(20);
  });

  it("handles off-centre boxes", () => {
    const f = computeFit([10, 10, 10], [12, 12, 12], 2);
    expect(f.scale).toBe(1);
    expect(f.offset).toEqual([-11, -11, -11]);
  });

  it.each([
    [[0, 0, 0], [0, 0, 0], 2],
    [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity], 2],
    [[0, 0, 0], [1, 1, 1], 0],
    [[0, 0, 0], [1, 1, 1], NaN],
  ] as const)("falls back to identity for degenerate input %#", (min, max, t) => {
    expect(computeFit(min, max, t)).toEqual({ scale: 1, offset: [0, 0, 0], floorY: 0 });
  });
});
