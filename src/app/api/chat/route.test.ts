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
vi.mock("@ai-sdk/groq", () => ({ createGroq: () => (id: string) => ({ id }) }));

import { MAX_OUTPUT_TOKENS, SYSTEM_PROMPT } from "@/lib/chat/config";
import { POST } from "./route";

let nextIp = 1;
// Each call gets its own client address unless a test passes one, so the
// in-memory rate limiter does not leak between unrelated tests.
const post = (body: unknown, raw?: string, ip = `10.0.0.${nextIp++}`) =>
  POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "x-forwarded-for": ip },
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
    vi.stubEnv("GROQ_API_KEY", "test-key");
    streamTextMock.mockClear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 503 without calling the model when the key is missing", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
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

  it("allows 10 requests per client per minute, then answers 429 without calling the model", async () => {
    const body = { messages: [userMsg("hi")] };
    for (let i = 0; i < 10; i++) {
      expect((await post(body, undefined, "192.0.2.50")).status).toBe(200);
    }
    expect(streamTextMock).toHaveBeenCalledTimes(10);

    const blocked = await post(body, undefined, "192.0.2.50");
    expect(blocked.status).toBe(429);
    const wait = Number(blocked.headers.get("retry-after"));
    expect(wait).toBeGreaterThanOrEqual(1);
    const json = await blocked.json();
    expect(json.error).toMatch(/too many requests/i);
    // The browser cannot read headers through useChat's error, so the body repeats the wait.
    expect(json.retryAfterSeconds).toBe(wait);
    expect(streamTextMock).toHaveBeenCalledTimes(10);

    // another client is unaffected
    expect((await post(body, undefined, "192.0.2.51")).status).toBe(200);
  });

  it("answers a failure before the stream starts with JSON, not an empty 500", async () => {
    streamTextMock.mockImplementationOnce(() => {
      throw new Error("boom at /srv/app.js with gsk_SECRETKEY123");
    });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post({ messages: [userMsg("hi")] });
    expect(res.status).toBe(500);
    expect(res.headers.get("content-type")).toContain("application/json");
    const text = await res.text();
    expect(text).not.toContain("boom");
    expect(text).not.toContain("gsk_");
    expect(JSON.stringify(spy.mock.calls)).not.toContain("SECRETKEY123");
    spy.mockRestore();
  });

  it("a model stream that breaks mid-reply ends with an error part, not a dropped response", async () => {
    streamTextMock.mockImplementationOnce(() => ({
      stream: new ReadableStream({
        pull() {
          throw new Error("socket hang up gsk_SECRETKEY123");
        },
      }),
    }));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await post({ messages: [userMsg("hi")] });
    expect(res.status).toBe(200);
    const text = await res.text(); // resolves: the body ends cleanly
    expect(text).toContain('"type":"error"');
    expect(text).toContain("Something went wrong. Please try again.");
    expect(text).not.toContain("socket hang up");
    expect(JSON.stringify(spy.mock.calls)).not.toContain("SECRETKEY123");
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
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
