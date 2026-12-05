import { describe, expect, it } from "vitest";
import { clientKey, createRateLimiter } from "./rate-limit";

function setup(limit = 3, windowMs = 60_000) {
  let t = 1_000_000;
  const limiter = createRateLimiter({ limit, windowMs, now: () => t });
  return { limiter, advance: (ms: number) => (t += ms) };
}

describe("createRateLimiter", () => {
  it("allows exactly `limit` hits (limit-1, limit)", () => {
    const { limiter } = setup(3);
    expect(limiter.check("a").ok).toBe(true);
    expect(limiter.check("a").ok).toBe(true);
    expect(limiter.check("a").ok).toBe(true);
  });

  it("blocks hit limit+1", () => {
    const { limiter } = setup(3);
    for (let i = 0; i < 3; i++) limiter.check("a");
    const r = limiter.check("a");
    expect(r.ok).toBe(false);
  });

  it("reports how long to wait, at least 1 second", () => {
    const { limiter, advance } = setup(1, 60_000);
    limiter.check("a");
    advance(10_000);
    const r = limiter.check("a");
    expect(r).toEqual({ ok: false, retryAfterSeconds: 50 });
    advance(49_900);
    const almost = limiter.check("a");
    expect(almost).toEqual({ ok: false, retryAfterSeconds: 1 });
  });

  it("allows again once the window has passed", () => {
    const { limiter, advance } = setup(1, 60_000);
    limiter.check("a");
    expect(limiter.check("a").ok).toBe(false);
    advance(60_000);
    expect(limiter.check("a").ok).toBe(true);
  });

  it("does not count blocked attempts against the caller", () => {
    const { limiter, advance } = setup(1, 60_000);
    limiter.check("a");
    advance(30_000);
    limiter.check("a"); // blocked, must not extend the window
    advance(30_000); // 60s after the only counted hit
    expect(limiter.check("a").ok).toBe(true);
  });

  it("keeps keys independent", () => {
    const { limiter } = setup(1);
    limiter.check("a");
    expect(limiter.check("a").ok).toBe(false);
    expect(limiter.check("b").ok).toBe(true);
  });

  it("stays bounded when there are many distinct keys", () => {
    let t = 0;
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: 1000,
      now: () => t,
      maxKeys: 10,
    });
    for (let i = 0; i < 100; i++) {
      t += 1;
      limiter.check(`k${i}`);
    }
    // The newest key is still tracked, so a second hit is blocked.
    expect(limiter.check("k99").ok).toBe(false);
  });
});

describe("clientKey", () => {
  const h = (init: Record<string, string>) => new Headers(init);
  it("uses the first x-forwarded-for entry", () => {
    expect(clientKey(h({ "x-forwarded-for": " 1.2.3.4 , 10.0.0.1" }))).toBe("1.2.3.4");
  });
  it("falls back to x-real-ip", () => {
    expect(clientKey(h({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
  });
  it("falls back to a shared key when no address is known", () => {
    expect(clientKey(h({}))).toBe("unknown");
    expect(clientKey(h({ "x-forwarded-for": "  " }))).toBe("unknown");
  });
});
