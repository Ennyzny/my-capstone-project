import { describe, expect, it } from "vitest";
import { GENERIC_ERROR, describeChatError } from "./errors";

describe("describeChatError", () => {
  it("shows the message from our own route's JSON error body", () => {
    const e = new Error(JSON.stringify({ error: "Too many requests. Please wait 12 seconds." }));
    expect(describeChatError(e)).toBe("Too many requests. Please wait 12 seconds.");
  });
  it.each([
    ["network failure", new Error("Failed to fetch")],
    ["html body", new Error("<html>500</html>")],
    ["json without error", new Error('{"detail":"x"}')],
    ["non-string error", new Error('{"error":{"stack":"secret"}}')],
    ["empty error", new Error('{"error":""}')],
    ["huge error", new Error(JSON.stringify({ error: "x".repeat(201) }))],
    ["not an Error", "boom"],
    ["undefined", undefined],
  ])("falls back to the generic text for %s", (_name, e) => {
    expect(describeChatError(e)).toBe(GENERIC_ERROR);
  });
  it("accepts an error of exactly 200 characters", () => {
    const text = "x".repeat(200);
    expect(describeChatError(new Error(JSON.stringify({ error: text })))).toBe(text);
  });
});
