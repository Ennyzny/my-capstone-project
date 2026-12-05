import { describe, expect, it } from "vitest";
import {
  LeadScoringError,
  MAX_QUANTITY,
  SUPPORTED_COUNTRIES,
  TIER_THRESHOLDS,
  leadInputSchema,
  scoreLead,
  tierFor,
} from "./lead-score";

const base = { purpose: "personal", quantity: 1 } as const;

describe("leadInputSchema", () => {
  it.each([
    [{ purpose: "personal", quantity: 1 }],
    [{ purpose: "business", quantity: MAX_QUANTITY, timeline: "later", country: "DE" }],
  ])("accepts %j", (input) => {
    expect(leadInputSchema.safeParse(input).success).toBe(true);
  });

  it.each([
    ["quantity min-1", { ...base, quantity: 0 }],
    ["quantity max+1", { ...base, quantity: MAX_QUANTITY + 1 }],
    ["fractional quantity", { ...base, quantity: 1.5 }],
    ["string quantity", { ...base, quantity: "5" }],
    ["unknown purpose", { ...base, purpose: "resale" }],
    ["unknown timeline", { ...base, timeline: "yesterday" }],
    ["country too long", { ...base, country: "DEU" }],
    ["country one letter", { ...base, country: "D" }],
    ["country whitespace only", { ...base, country: "  " }],
    ["non-object", "nope"],
    ["null", null],
  ])("rejects %s", (_name, input) => {
    expect(leadInputSchema.safeParse(input).success).toBe(false);
  });
});

describe("scoreLead", () => {
  it("scores the weakest valid order low and cold", () => {
    const r = scoreLead({ ...base });
    expect(r.score).toBe(20); // 15 purpose + 5 quantity, nothing else
    expect(r.tier).toBe("cold");
  });

  it("scores the strongest order 100 and hot", () => {
    const r = scoreLead({
      purpose: "business",
      quantity: 50,
      timeline: "this-week",
      country: "DE",
    });
    expect(r.score).toBe(100);
    expect(r.tier).toBe("hot");
    expect(r.factors.every((f) => f.points === f.max)).toBe(true);
  });

  it.each([
    [1, 5],
    [2, 10],
    [9, 10],
    [10, 20],
    [49, 20],
    [50, 30],
    [MAX_QUANTITY, 30],
  ])("quantity %i earns %i points", (quantity, points) => {
    const f = scoreLead({ ...base, quantity }).factors.find((x) => x.key === "quantity");
    expect(f?.points).toBe(points);
  });

  it("marks missing optional fields as 'Not given' with zero points", () => {
    const r = scoreLead({ ...base });
    for (const key of ["timeline", "delivery"] as const) {
      const f = r.factors.find((x) => x.key === key);
      expect(f).toMatchObject({ points: 0, detail: "Not given" });
    }
  });

  it("accepts a lowercase country code", () => {
    const f = scoreLead({ ...base, country: "de" }).factors.find((x) => x.key === "delivery");
    expect(f?.points).toBe(15);
  });

  it("score always equals the sum of the factor points", () => {
    const r = scoreLead({ purpose: "gift", quantity: 12, timeline: "this-month", country: "AT" });
    expect(r.score).toBe(r.factors.reduce((n, f) => n + f.points, 0));
  });

  it("throws a visitor-safe LeadScoringError for an unsupported country", () => {
    expect(() => scoreLead({ ...base, country: "US" })).toThrow(LeadScoringError);
    expect(() => scoreLead({ ...base, country: "us" })).toThrow(
      "We can't deliver to US yet, so this order can't be scored.",
    );
  });

  it.each(SUPPORTED_COUNTRIES)("delivers to %s", (country) => {
    expect(() => scoreLead({ ...base, country })).not.toThrow();
  });
});

describe("tierFor", () => {
  it.each([
    [TIER_THRESHOLDS.warm - 1, "cold"],
    [TIER_THRESHOLDS.warm, "warm"],
    [TIER_THRESHOLDS.hot - 1, "warm"],
    [TIER_THRESHOLDS.hot, "hot"],
    [100, "hot"],
    [0, "cold"],
  ] as const)("score %i is %s", (score, tier) => {
    expect(tierFor(score)).toBe(tier);
  });
});
