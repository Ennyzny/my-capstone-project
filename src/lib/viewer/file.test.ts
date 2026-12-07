import { describe, expect, it } from "vitest";
import { MAX_MODEL_BYTES, formatBytes, validateModelFile } from "./file";

describe("validateModelFile", () => {
  it("accepts a .glb at 1 byte and at the limit", () => {
    expect(validateModelFile({ name: "a.glb", size: 1 })).toBeNull();
    expect(validateModelFile({ name: "a.glb", size: MAX_MODEL_BYTES })).toBeNull();
  });
  it("rejects empty and over-limit files", () => {
    expect(validateModelFile({ name: "a.glb", size: 0 })).toMatch(/empty/);
    expect(validateModelFile({ name: "a.glb", size: MAX_MODEL_BYTES + 1 })).toMatch(/too large/);
  });
  it("is case-insensitive and trims the name", () => {
    expect(validateModelFile({ name: " MODEL.GLB ", size: 10 })).toBeNull();
  });
  it.each(["a.gltf", "a.glb.txt", "glb", "   ", ""])("rejects extension of %j", (name) => {
    expect(validateModelFile({ name, size: 10 })).toMatch(/\.glb/);
  });
  it.each([
    [undefined, 10],
    [42, 10],
    ["a.glb", "10"],
    ["a.glb", undefined],
  ])("rejects non-file input %j %j", (name, size) => {
    expect(validateModelFile({ name, size })).toBe("That is not a file.");
  });
});

describe("formatBytes", () => {
  it("formats units", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(3.5 * 1024 * 1024)).toBe("3.5 MB");
  });
});
