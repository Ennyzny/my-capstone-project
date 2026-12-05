import { describe, expect, it } from "vitest";
import { BOTTOM_THRESHOLD_PX, isNearBottom, nextPinned } from "./scroll";

const m = (scrollTop: number, scrollHeight = 1000, clientHeight = 400) => ({
  scrollTop,
  scrollHeight,
  clientHeight,
});
// bottom is scrollTop = 600

describe("isNearBottom", () => {
  it("is true exactly at the bottom", () => {
    expect(isNearBottom(m(600))).toBe(true);
  });
  it("is true at the threshold", () => {
    expect(isNearBottom(m(600 - BOTTOM_THRESHOLD_PX))).toBe(true);
  });
  it("is false just past the threshold", () => {
    expect(isNearBottom(m(600 - BOTTOM_THRESHOLD_PX - 1))).toBe(false);
  });
  it("is true when content is shorter than the viewport", () => {
    expect(isNearBottom(m(0, 300, 400))).toBe(true);
  });
});

describe("nextPinned", () => {
  it("releases the pin when the user scrolls up", () => {
    expect(nextPinned(true, 600, m(300))).toBe(false);
  });
  it("stays released while the user is away and content streams in", () => {
    // scrollTop unchanged, scrollHeight grows: not a user scroll
    expect(nextPinned(false, 300, m(300, 1200))).toBe(false);
  });
  it("re-pins when the user returns to the bottom", () => {
    expect(nextPinned(false, 300, m(590))).toBe(true);
  });
  it("stays pinned when content grows and scrollTop did not move up", () => {
    // a token arrived: scrollHeight grew so we are now 80px from the bottom,
    // but scrollTop did not decrease
    expect(nextPinned(true, 600, m(600, 1080))).toBe(true);
  });
  it("releases on a small deliberate scroll up beyond the threshold", () => {
    expect(nextPinned(true, 600, m(600 - BOTTOM_THRESHOLD_PX - 10))).toBe(false);
  });
});
