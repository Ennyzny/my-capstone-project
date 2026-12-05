import { describe, expect, it } from "vitest";
import {
  GENERIC_ERROR,
  describeChatError,
  summarizeUpstreamError,
} from "./errors";

describe("summarizeUpstreamError", () => {
  it("reports name, status and message", () => {
    const e = Object.assign(new Error("Invalid API Key"), {
      name: "AI_APICallError",
      statusCode: 401,
    });
    expect(summarizeUpstreamError(e)).toBe(
      "AI_APICallError status=401 message=Invalid API Key",
    );
  });
  it("uses n/a when there is no status", () => {
    expect(summarizeUpstreamError(new Error("boom"))).toBe(
      "Error status=n/a message=boom",
    );
  });
  it.each([
    ["groq key", "bad key gsk_abcDEF123_xyz-9 given", "gsk_abcDEF123_xyz-9"],
    ["bearer token", "header Authorization: Bearer secrettoken123", "secrettoken123"],
    ["sk key", "key sk-ant-api03-ABCDEFGH1234", "ABCDEFGH1234"],
  ])("masks a %s", (_n, message, secret) => {
    const out = summarizeUpstreamError(new Error(message));
    expect(out).not.toContain(secret);
    expect(out).toContain("***");
  });
  it("cuts long messages to 300 characters", () => {
    const out = summarizeUpstreamError(new Error("x".repeat(1000)));
    const message = out.split("message=")[1];
    expect(message).toHaveLength(300);
  });
  it("does not include request bodies or headers", () => {
    const e = Object.assign(new Error("fail"), {
      requestBodyValues: { messages: [{ content: "private user text" }] },
      responseHeaders: { authorization: "Bearer topsecret" },
    });
    const out = summarizeUpstreamError(e);
    expect(out).not.toContain("private user text");
    expect(out).not.toContain("topsecret");
  });
  it.each([null, undefined, "text", 42])("handles non-error value %j", (v) => {
    expect(summarizeUpstreamError(v)).toBe("non-error value thrown");
  });
});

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
