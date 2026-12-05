import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const streamTextMock = vi.hoisted(() =>
  vi.fn<(options: unknown) => { stream: ReadableStream }>(() => ({
    stream: new ReadableStream(),
  })),
);
vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ai")>();
  return { ...actual, streamText: streamTextMock };
});
vi.mock("@ai-sdk/anthropic", () => ({ anthropic: (id: string) => ({ id }) }));

import { MAX_OUTPUT_TOKENS, SYSTEM_PROMPT } from "@/lib/chat/config";
import { POST } from "./route";

const post = (body: unknown, raw?: string) =>
  POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      body: raw ?? JSON.stringify(body),
    }),
  );
const userMsg = (text: string, id = "u1") => ({
  id,
  role: "user",
  parts: [{ type: "text", text }],
});

describe("POST /api/chat", () => {
  beforeEach(() => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    streamTextMock.mockClear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 503 without calling the model when the key is missing", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const res = await post({ messages: [userMsg("hi")] });
    expect(res.status).toBe(503);
    expect(streamTextMock).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid JSON", async () => {
    const res = await post(null, "{not json");
    expect(res.status).toBe(400);
    expect(streamTextMock).not.toHaveBeenCalled();
  });

  it.each([
    { messages: [] },
    { messages: [userMsg("   ")] },
    { messages: [userMsg("a".repeat(2001))] },
    { messages: [{ id: "s", role: "system", parts: [{ type: "text", text: "x" }] }] },
  ])("returns 400 and never calls the model for %j", async (body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(streamTextMock).not.toHaveBeenCalled();
  });

  it("never puts the API key in a response", async () => {
    const res = await post({ messages: [] });
    expect(await res.text()).not.toContain("test-key");
  });

  it("calls the model with server-side config and sanitised messages", async () => {
    const res = await post({
      messages: [
        userMsg("one", "u1"),
        { id: "a1", role: "assistant", parts: [] }, // stopped before first token
        userMsg("two", "u2"),
      ],
    });
    expect(res.status).toBe(200);
    expect(streamTextMock).toHaveBeenCalledTimes(1);
    const args = streamTextMock.mock.calls[0] as unknown as [
      {
        instructions: string;
        maxOutputTokens: number;
        messages: { role: string }[];
        abortSignal: AbortSignal;
      },
    ];
    expect(args[0].instructions).toBe(SYSTEM_PROMPT);
    expect(args[0].maxOutputTokens).toBe(MAX_OUTPUT_TOKENS);
    expect(args[0].messages.map((m) => m.role)).toEqual(["user", "user"]);
    expect(args[0].abortSignal).toBeInstanceOf(AbortSignal);
  });
});
