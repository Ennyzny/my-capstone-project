import { describe, expect, it } from "vitest";
import { applyPatch, sanitizePatch, type MaterialInfo } from "./materials";
import { getPreset, ENV_PRESETS } from "./presets";

const mats: MaterialInfo[] = [
  { id: "a", name: "A", color: "#111111", metalness: 0, roughness: 1, wireframe: false },
  { id: "b", name: "B", color: "#222222", metalness: 0, roughness: 1, wireframe: false },
];

describe("sanitizePatch", () => {
  it("clamps metalness and roughness to 0..1", () => {
    expect(sanitizePatch({ metalness: -1, roughness: 2 })).toEqual({ metalness: 0, roughness: 1 });
    expect(sanitizePatch({ metalness: 0, roughness: 1 })).toEqual({ metalness: 0, roughness: 1 });
  });
  it("lower-cases valid colours and drops invalid ones", () => {
    expect(sanitizePatch({ color: "#ABCDEF" })).toEqual({ color: "#abcdef" });
    for (const color of ["red", "#abc", "#12345g", "", "#1234567"]) {
      expect(sanitizePatch({ color })).toEqual({});
    }
  });
  it("drops non-finite numbers and non-boolean wireframe", () => {
    expect(sanitizePatch({ metalness: NaN, roughness: Infinity })).toEqual({});
    expect(sanitizePatch({ wireframe: "yes" as unknown as boolean })).toEqual({});
  });
});

describe("applyPatch", () => {
  it("patches only the targeted material", () => {
    const out = applyPatch(mats, "b", { roughness: 0.2 });
    expect(out[0]).toBe(mats[0]);
    expect(out[1].roughness).toBe(0.2);
  });
  it("patches every material for 'all'", () => {
    expect(applyPatch(mats, "all", { wireframe: true }).every((m) => m.wireframe)).toBe(true);
  });
  it("ignores an unknown target", () => {
    expect(applyPatch(mats, "zzz", { wireframe: true })).toEqual(mats);
  });
});

describe("getPreset", () => {
  it("falls back to the first preset", () => {
    expect(getPreset("nope")).toBe(ENV_PRESETS[0]);
    expect(getPreset("night").id).toBe("night");
  });
});
