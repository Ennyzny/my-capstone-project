import { describe, expect, it } from "vitest";
import {
  DEFAULT_HEALTH_URL,
  buildReport,
  extractTitle,
  resolveHealthUrl,
} from "./health";

describe("resolveHealthUrl", () => {
  it("accepts https and http URLs", () => {
    expect(resolveHealthUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(resolveHealthUrl(" http://example.com/a ")).toBe("http://example.com/a");
  });
  it.each([undefined, null, 42, "", "   ", "not a url", "file:///etc/passwd", "javascript:alert(1)"])(
    "falls back to the default for %j",
    (value) => {
      expect(resolveHealthUrl(value)).toBe(DEFAULT_HEALTH_URL);
    },
  );
});

describe("extractTitle", () => {
  it("returns a trimmed string title", () => {
    expect(extractTitle({ title: "  hello " })).toBe("hello");
  });
  it.each([null, undefined, "x", 1, [], {}, { title: 5 }, { title: "  " }])(
    "returns null for %j",
    (body) => {
      expect(extractTitle(body)).toBeNull();
    },
  );
});

describe("buildReport", () => {
  const now = new Date("2026-01-02T03:04:05.000Z");
  it("marks 2xx as ok", () => {
    expect(buildReport("s", 200, { title: "t" }, now)).toEqual({
      ok: true, status: 200, source: "s", title: "t", fetchedAt: now.toISOString(),
    });
    expect(buildReport("s", 299, null, now).ok).toBe(true);
  });
  it("marks non-2xx as not ok at the boundaries", () => {
    expect(buildReport("s", 199, null, now).ok).toBe(false);
    expect(buildReport("s", 300, null, now).ok).toBe(false);
    expect(buildReport("s", 500, null, now).ok).toBe(false);
  });
});
