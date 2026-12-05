import { describe, expect, it } from "vitest";
import { nextTabIndex, trapFocusTarget } from "./keyboard";

describe("nextTabIndex", () => {
  it("moves right and wraps from last to first", () => {
    expect(nextTabIndex("ArrowRight", 0, 3)).toBe(1);
    expect(nextTabIndex("ArrowRight", 2, 3)).toBe(0);
  });
  it("moves left and wraps from first to last", () => {
    expect(nextTabIndex("ArrowLeft", 2, 3)).toBe(1);
    expect(nextTabIndex("ArrowLeft", 0, 3)).toBe(2);
  });
  it("Home and End jump to the ends", () => {
    expect(nextTabIndex("Home", 2, 3)).toBe(0);
    expect(nextTabIndex("End", 0, 3)).toBe(2);
  });
  it("ignores other keys and empty lists", () => {
    expect(nextTabIndex("Enter", 0, 3)).toBeNull();
    expect(nextTabIndex("ArrowDown", 0, 3)).toBeNull();
    expect(nextTabIndex("ArrowRight", 0, 0)).toBeNull();
  });
  it("handles a single tab", () => {
    expect(nextTabIndex("ArrowRight", 0, 1)).toBe(0);
    expect(nextTabIndex("ArrowLeft", 0, 1)).toBe(0);
  });
});

describe("trapFocusTarget", () => {
  it("wraps Tab from last to first", () => {
    expect(trapFocusTarget(2, 3, false)).toBe(0);
  });
  it("lets Tab proceed normally before the last element", () => {
    expect(trapFocusTarget(0, 3, false)).toBeNull();
    expect(trapFocusTarget(1, 3, false)).toBeNull();
  });
  it("wraps Shift+Tab from first to last", () => {
    expect(trapFocusTarget(0, 3, true)).toBe(2);
  });
  it("lets Shift+Tab proceed normally after the first element", () => {
    expect(trapFocusTarget(1, 3, true)).toBeNull();
    expect(trapFocusTarget(2, 3, true)).toBeNull();
  });
  it("pulls focus back in when it is on the dialog or outside (-1)", () => {
    expect(trapFocusTarget(-1, 3, false)).toBe(0);
    expect(trapFocusTarget(-1, 3, true)).toBe(2);
  });
  it("does nothing with no focusable elements", () => {
    expect(trapFocusTarget(-1, 0, false)).toBeNull();
  });
  it("single element traps both directions", () => {
    expect(trapFocusTarget(0, 1, false)).toBe(0);
    expect(trapFocusTarget(0, 1, true)).toBe(0);
  });
});
