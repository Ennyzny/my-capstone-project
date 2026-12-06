import { describe, expect, it } from "vitest";
import { pickDelay, runFakeRequest, shouldFail } from "./fakeRequest";

describe("pickDelay", () => {
  it("hits both ends of the range", () => {
    expect(pickDelay(900, 2200, () => 0)).toBe(900);
    expect(pickDelay(900, 2200, () => 0.999999)).toBe(2200);
  });
  it("tolerates swapped and negative bounds", () => {
    expect(pickDelay(2200, 900, () => 0)).toBe(900);
    expect(pickDelay(-50, 100, () => 0)).toBe(0);
  });
});

describe("shouldFail", () => {
  it("fails below the rate and succeeds at or above it", () => {
    expect(shouldFail("random", 0.2, () => 0.199)).toBe(true);
    expect(shouldFail("random", 0.2, () => 0.2)).toBe(false);
    expect(shouldFail("random", 0.2, () => 0.201)).toBe(false);
  });
  it("clamps the rate", () => {
    expect(shouldFail("random", -1, () => 0)).toBe(false);
    expect(shouldFail("random", 5, () => 0.999)).toBe(true);
  });
  it("forced outcomes ignore the random source", () => {
    expect(shouldFail("success", 1, () => 0)).toBe(false);
    expect(shouldFail("failure", 0, () => 0.99)).toBe(true);
  });
});

describe("runFakeRequest", () => {
  it("waits the picked delay then resolves", async () => {
    const waited: number[] = [];
    await runFakeRequest({
      outcome: "success",
      minMs: 100,
      maxMs: 100,
      wait: async (ms) => void waited.push(ms),
    });
    expect(waited).toEqual([100]);
  });
  it("rejects on forced failure", async () => {
    await expect(
      runFakeRequest({ outcome: "failure", wait: async () => {} }),
    ).rejects.toThrow("Request failed");
  });
  it("fails the first 20% of the random range by default", async () => {
    // random() is called twice per request (delay, then outcome).
    const outcomeDraw = (value: number) => {
      let call = 0;
      return () => (call++ === 0 ? 0 : value);
    };
    await expect(
      runFakeRequest({ random: outcomeDraw(0.19), wait: async () => {} }),
    ).rejects.toThrow();
    await expect(
      runFakeRequest({ random: outcomeDraw(0.2), wait: async () => {} }),
    ).resolves.toBeUndefined();
  });
});
