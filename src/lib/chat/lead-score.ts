import { z } from "zod";

/**
 * Pure lead-scoring logic for the `scoreLead` chat tool (see tools.ts).
 * No React, no Next. The model only supplies what the visitor said; every
 * number comes from here, so it is deterministic and unit-tested.
 *
 * Every field in the schema is a field the model can get wrong, so the schema
 * is small: three things the visitor actually says, and one that is optional.
 */

/**
 * Delivery countries (ISO 3166-1 alpha-2).
 * TODO: confirm the real list with the shop owner; this is a placeholder.
 */
export const SUPPORTED_COUNTRIES = [
  "BA", "HR", "RS", "SI", "ME", "MK", "AT", "DE", "IT", "FR", "NL", "BE",
] as const;

export const PURPOSES = ["personal", "gift", "business"] as const;
export const TIMELINES = ["this-week", "this-month", "later"] as const;

export const MAX_QUANTITY = 10_000;

export const leadInputSchema = z.object({
  purpose: z
    .enum(PURPOSES)
    .describe("What the visitor is buying for: themselves, a gift, or a business."),
  quantity: z
    .number()
    .int()
    .min(1)
    .max(MAX_QUANTITY)
    .describe("How many items the visitor wants. Only use a number the visitor said."),
  timeline: z
    .enum(TIMELINES)
    .optional()
    .describe("When they need it. Omit it if the visitor did not say."),
  country: z
    .string()
    .regex(/^[A-Za-z]{2}$/)
    .optional()
    .describe("Delivery country as a 2-letter ISO code, e.g. DE. Omit it if the visitor did not say."),
});

export type LeadInput = z.infer<typeof leadInputSchema>;
export type LeadTier = "hot" | "warm" | "cold";

export type LeadFactor = {
  key: "purpose" | "quantity" | "timeline" | "delivery";
  label: string;
  points: number;
  max: number;
  /** Short plain-language reason, shown on the card. */
  detail: string;
};

export type LeadScore = {
  /** 0 to 100: the sum of the factor points. */
  score: number;
  tier: LeadTier;
  factors: LeadFactor[];
  nextStep: string;
};

/**
 * Thrown by the tool when it cannot produce a score. The message is written
 * for the visitor: it is sent to the browser as the tool's `errorText`
 * (the route runs with `redactToolErrors: false`), so never put internals in it.
 */
export class LeadScoringError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LeadScoringError";
  }
}

const PURPOSE_POINTS: Record<(typeof PURPOSES)[number], [number, string]> = {
  business: [30, "Buying for a business"],
  gift: [20, "Buying a gift"],
  personal: [15, "Buying for themselves"],
};

const TIMELINE_POINTS: Record<(typeof TIMELINES)[number], [number, string]> = {
  "this-week": [25, "Needs it this week"],
  "this-month": [15, "Needs it this month"],
  later: [5, "No rush"],
};

function quantityPoints(quantity: number): [number, string] {
  if (quantity >= 50) return [30, `${quantity} items: a bulk order`];
  if (quantity >= 10) return [20, `${quantity} items: a small batch`];
  if (quantity >= 2) return [10, `${quantity} items`];
  return [5, "A single item"];
}

export const TIER_THRESHOLDS = { hot: 70, warm: 40 } as const;

export function tierFor(score: number): LeadTier {
  if (score >= TIER_THRESHOLDS.hot) return "hot";
  if (score >= TIER_THRESHOLDS.warm) return "warm";
  return "cold";
}

const NEXT_STEP: Record<LeadTier, string> = {
  hot: "Strong fit. Offer to connect them with the shop owner today.",
  warm: "Good fit. Ask about timing or quantity, then suggest the contact page.",
  cold: "Early stage. Keep helping them browse; no hard sell.",
};

/** Throws `LeadScoringError` when the order cannot be scored or delivered. */
export function scoreLead(input: LeadInput): LeadScore {
  const country = input.country?.toUpperCase();
  if (
    country !== undefined &&
    !(SUPPORTED_COUNTRIES as readonly string[]).includes(country)
  ) {
    throw new LeadScoringError(
      `We can't deliver to ${country} yet, so this order can't be scored.`,
    );
  }

  const [purposePts, purposeWhy] = PURPOSE_POINTS[input.purpose];
  const [qtyPts, qtyWhy] = quantityPoints(input.quantity);
  const timeline = input.timeline ? TIMELINE_POINTS[input.timeline] : undefined;

  const factors: LeadFactor[] = [
    { key: "purpose", label: "Purpose", points: purposePts, max: 30, detail: purposeWhy },
    { key: "quantity", label: "Quantity", points: qtyPts, max: 30, detail: qtyWhy },
    {
      key: "timeline",
      label: "Timing",
      points: timeline?.[0] ?? 0,
      max: 25,
      detail: timeline?.[1] ?? "Not given",
    },
    {
      key: "delivery",
      label: "Delivery",
      points: country ? 15 : 0,
      max: 15,
      detail: country ? `We deliver to ${country}` : "Not given",
    },
  ];

  const score = factors.reduce((sum, f) => sum + f.points, 0);
  const tier = tierFor(score);
  return { score, tier, factors, nextStep: NEXT_STEP[tier] };
}
