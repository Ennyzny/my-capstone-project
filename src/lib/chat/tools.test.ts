import { afterEach, describe, expect, it, vi } from "vitest";
import { LeadScoringError } from "./lead-score";
import { chatTools, runScoreLead } from "./tools";

afterEach(() => vi.restoreAllMocks());

describe("chatTools.scoreLead", () => {
  it("is described for the model and has a typed input schema", () => {
    const t = chatTools.scoreLead;
    expect(t.description).toMatch(/score/i);
    expect(t.inputSchema).toBeDefined();
  });

  it("execute returns the LeadScore shape", async () => {
    const out = await chatTools.scoreLead.execute!(
      { purpose: "business", quantity: 20, country: "DE" },
      { toolCallId: "t1", messages: [] } as never,
    );
    expect(out).toMatchObject({
      score: expect.any(Number),
      tier: expect.stringMatching(/^(hot|warm|cold)$/),
      factors: expect.any(Array),
      nextStep: expect.any(String),
    });
  });

  it("execute rejects with the visitor-safe message for an unsupported country", async () => {
    await expect(
      chatTools.scoreLead.execute!(
        { purpose: "gift", quantity: 2, country: "US" },
        { toolCallId: "t2", messages: [] } as never,
      ),
    ).rejects.toThrow("We can't deliver to US yet");
  });
});

describe("runScoreLead", () => {
  it("does not leak an unexpected exception's text, and does not log the input", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    // @ts-expect-error: force a TypeError inside scoreLead with a bad shape
    const call = () => runScoreLead({ purpose: "nope", quantity: 1, country: 5 });
    expect(call).toThrow(LeadScoringError);
    expect(call).toThrow("The lead check hit a problem. Please try again.");
    expect(spy).toHaveBeenCalled();
    expect(JSON.stringify(spy.mock.calls)).not.toContain("nope");
  });
});
