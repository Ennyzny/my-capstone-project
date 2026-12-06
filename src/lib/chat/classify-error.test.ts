import { describe, expect, it } from "vitest";
import { STREAM_ERROR_TEXT, classifyChatError } from "./errors";

const none = { hadPartialReply: false };
const partial = { hadPartialReply: true };

describe("classifyChatError", () => {
  it("a failed fetch is a network error, in Chrome and Safari wording", () => {
    for (const message of ["Failed to fetch", "Load failed", "NetworkError when attempting to fetch"]) {
      expect(classifyChatError(new TypeError(message), none).kind).toBe("network");
    }
  });

  it("the same TypeError after text appeared is an interruption", () => {
    const info = classifyChatError(new TypeError("network error"), partial);
    expect(info.kind).toBe("interrupted");
    expect(info.detail).toContain("incomplete");
  });

  it("the route's in-stream error text is an interruption", () => {
    expect(classifyChatError(new Error(STREAM_ERROR_TEXT), none).kind).toBe("interrupted");
    expect(classifyChatError(new Error(STREAM_ERROR_TEXT), partial).detail).toContain("incomplete");
  });

  it("a 429 body gives a rate limit with a clamped wait", () => {
    const body = (n: number) => new Error(JSON.stringify({ error: "x", retryAfterSeconds: n }));
    expect(classifyChatError(body(12), none)).toMatchObject({ kind: "rate-limit", retryAfterSeconds: 12 });
    expect(classifyChatError(body(0), none).retryAfterSeconds).toBe(1); // boundary: min
    expect(classifyChatError(body(1), none).retryAfterSeconds).toBe(1);
    expect(classifyChatError(body(300), none).retryAfterSeconds).toBe(300);
    expect(classifyChatError(body(301), none).retryAfterSeconds).toBe(300); // boundary: max+1
    expect(classifyChatError(body(2.2), none).retryAfterSeconds).toBe(3);
  });

  it("ignores a non-numeric or non-finite wait", () => {
    const e = new Error(JSON.stringify({ error: "x", retryAfterSeconds: "soon" }));
    expect(classifyChatError(e, none).kind).toBe("server");
  });

  it("shows our own short error body, but never long or unknown text", () => {
    expect(classifyChatError(new Error(JSON.stringify({ error: "The chat is not configured." })), none).detail).toBe(
      "The chat is not configured.",
    );
    const long = classifyChatError(new Error(JSON.stringify({ error: "x".repeat(201) })), none);
    expect(long.detail).not.toContain("xxx");
    const html = classifyChatError(new Error("<html>stack at /srv/app.js</html>"), none);
    expect(html.detail).not.toContain("/srv");
  });

  it("non-Error values and bad shapes fall back to the generic server message", () => {
    for (const v of [undefined, null, "boom", 42, {}, new Error("")]) {
      expect(classifyChatError(v, none).kind).toBe("server");
    }
  });
});
