import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";

/**
 * Runs the REAL route and the REAL tool through the SDK's streaming pipeline,
 * with only the language model faked. route.test.ts mocks `streamText`, so it
 * proves nothing about tools; this file does (CLAUDE.md rule 10).
 */
const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

const toolCallStep = (input: unknown) => ({
  stream: simulateReadableStream({
    chunks: [
      { type: "tool-call" as const, toolCallId: "call-1", toolName: "scoreLead", input: JSON.stringify(input) },
      { type: "finish" as const, finishReason: { unified: "tool-calls" as const, raw: undefined }, usage },
    ],
  }),
});
const textStep = (text: string) => ({
  stream: simulateReadableStream({
    chunks: [
      { type: "text-start" as const, id: "t1" },
      { type: "text-delta" as const, id: "t1", delta: text },
      { type: "text-end" as const, id: "t1" },
      { type: "finish" as const, finishReason: { unified: "stop" as const, raw: undefined }, usage },
    ],
  }),
});

let model: MockLanguageModelV4;
vi.mock("@ai-sdk/groq", () => ({ createGroq: () => () => model }));

import { POST } from "./route";

async function chunks(input: unknown) {
  model = new MockLanguageModelV4({
    doStream: [toolCallStep(input), textStep("Done.")],
  });
  const res = await POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "x-forwarded-for": `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
      body: JSON.stringify({
        messages: [{ id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] }],
      }),
    }),
  );
  const text = await res.text();
  return text
    .split("\n")
    .filter((l) => l.startsWith("data: ") && !l.includes("[DONE]"))
    .map((l) => JSON.parse(l.slice(6)) as Record<string, unknown>);
}

describe("POST /api/chat with the scoreLead tool", () => {
  beforeEach(() => vi.stubEnv("GROQ_API_KEY", "test-key"));
  afterEach(() => vi.unstubAllEnvs());

  it("streams the tool input, runs the tool, then the model's answer", async () => {
    const out = await chunks({ purpose: "business", quantity: 60, timeline: "this-week", country: "DE" });
    const types = out.map((c) => c.type);
    expect(types).toContain("tool-input-available");
    const result = out.find((c) => c.type === "tool-output-available");
    expect(result).toMatchObject({
      toolCallId: "call-1",
      output: { score: 100, tier: "hot" },
    });
    expect(types.indexOf("tool-output-available")).toBeLessThan(types.indexOf("text-delta"));
  });

  it("sends the tool's own visitor-safe message when it fails", async () => {
    const out = await chunks({ purpose: "gift", quantity: 2, country: "US" });
    const err = out.find((c) => c.type === "tool-output-error");
    expect(err).toMatchObject({ toolCallId: "call-1" });
    expect(err?.errorText).toBe("We can't deliver to US yet, so this order can't be scored.");
  });

  it("reports invalid tool input (model sent bad args) as an error, not a crash", async () => {
    const out = await chunks({ purpose: "business", quantity: 0 });
    const err = out.find((c) => c.type === "tool-input-error" || c.type === "tool-output-error");
    expect(err).toBeDefined();
    // the schema-validation dump is not forwarded, only the generic text
    expect(err?.errorText).toBe("Something went wrong. Please try again.");
    expect(out.some((c) => c.type === "tool-output-available")).toBe(false);
    expect(out.some((c) => c.type === "finish")).toBe(true);
  });
});
