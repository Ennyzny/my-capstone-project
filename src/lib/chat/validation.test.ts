import { describe, expect, it } from "vitest";
import { LIMITS } from "./config";
import { parseChatRequest } from "./validation";

const user = (text: unknown, id = "u") => ({
  id,
  role: "user",
  parts: [{ type: "text", text }],
});
const assistant = (parts: unknown[], id = "a") => ({
  id,
  role: "assistant",
  parts,
});
const body = (...messages: unknown[]) => ({ messages });

describe("parseChatRequest", () => {
  it("accepts a single user message and trims it", () => {
    const r = parseChatRequest(body(user("  hello  ")));
    expect(r).toEqual({
      ok: true,
      messages: [
        { id: "u", role: "user", parts: [{ type: "text", text: "hello" }] },
      ],
    });
  });

  it.each([null, undefined, "x", 42, [], {}, { messages: "no" }])(
    "rejects a non-conforming body: %j",
    (b) => {
      expect(parseChatRequest(b).ok).toBe(false);
    },
  );

  it("rejects an empty messages array", () => {
    expect(parseChatRequest(body()).ok).toBe(false);
  });

  describe("user message length", () => {
    const max = LIMITS.maxUserChars;
    it("rejects empty (min-1 = 0)", () => {
      expect(parseChatRequest(body(user(""))).ok).toBe(false);
    });
    it("accepts 1 character (min)", () => {
      expect(parseChatRequest(body(user("a"))).ok).toBe(true);
    });
    it("accepts exactly max characters", () => {
      expect(parseChatRequest(body(user("a".repeat(max)))).ok).toBe(true);
    });
    it("rejects max+1 characters", () => {
      expect(parseChatRequest(body(user("a".repeat(max + 1)))).ok).toBe(false);
    });
    it("rejects whitespace-only", () => {
      expect(parseChatRequest(body(user(" \n\t "))).ok).toBe(false);
    });
    it("measures length after trimming", () => {
      const padded = ` ${"a".repeat(max)} `;
      expect(parseChatRequest(body(user(padded))).ok).toBe(true);
    });
    it.each([42, null, undefined, {}, ["a"]])(
      "rejects non-string text: %j",
      (text) => {
        expect(parseChatRequest(body(user(text))).ok).toBe(false);
      },
    );
  });

  describe("message count", () => {
    const many = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        i % 2 === 0 ? user("hi", `u${i}`) : assistant([{ type: "text", text: "yo" }], `a${i}`),
      );
    it("accepts exactly max messages (ends on a user message)", () => {
      const n = LIMITS.maxMessages - 1; // odd count ends on a user message
      expect(parseChatRequest(body(...many(n))).ok).toBe(true);
    });
    it("rejects max+1 messages", () => {
      expect(parseChatRequest(body(...many(LIMITS.maxMessages + 1))).ok).toBe(
        false,
      );
    });
  });

  describe("roles and shape", () => {
    it.each(["system", "tool", "", 1, null])("rejects role %j", (role) => {
      expect(
        parseChatRequest(
          body({ id: "x", role, parts: [{ type: "text", text: "hi" }] }),
        ).ok,
      ).toBe(false);
    });
    it("rejects a message without parts", () => {
      expect(parseChatRequest(body({ id: "x", role: "user" })).ok).toBe(false);
    });
    it("rejects non-object messages", () => {
      expect(parseChatRequest(body("hi")).ok).toBe(false);
      expect(parseChatRequest(body(null)).ok).toBe(false);
    });
    it("generates an id when missing", () => {
      const r = parseChatRequest(
        body({ role: "user", parts: [{ type: "text", text: "hi" }] }),
      );
      expect(r.ok && r.messages[0].id.length).toBeGreaterThan(0);
    });
  });

  describe("sanitising (stop, then send again)", () => {
    it("drops an empty assistant message left by a stopped reply", () => {
      const r = parseChatRequest(
        body(user("one", "u1"), assistant([], "a1"), user("two", "u2")),
      );
      expect(r.ok && r.messages.map((m) => m.id)).toEqual(["u1", "u2"]);
    });
    it("drops an assistant message with only reasoning parts", () => {
      const r = parseChatRequest(
        body(
          user("one", "u1"),
          assistant([{ type: "reasoning", text: "hmm" }], "a1"),
          user("two", "u2"),
        ),
      );
      expect(r.ok && r.messages.map((m) => m.id)).toEqual(["u1", "u2"]);
    });
    it("keeps a partial (stopped) assistant reply that has text", () => {
      const r = parseChatRequest(
        body(
          user("one", "u1"),
          assistant([{ type: "text", text: "Half an ans", state: "streaming" }], "a1"),
          user("two", "u2"),
        ),
      );
      expect(r.ok && r.messages.map((m) => m.id)).toEqual(["u1", "a1", "u2"]);
    });
    it("strips non-text parts and extra fields", () => {
      const r = parseChatRequest(
        body(
          user("hi", "u1"),
          assistant(
            [
              { type: "reasoning", text: "secret" },
              { type: "tool-evil", input: {} },
              { type: "text", text: "answer" },
            ],
            "a1",
          ),
          user("next", "u2"),
        ),
      );
      expect(r.ok && r.messages[1].parts).toEqual([
        { type: "text", text: "answer" },
      ]);
    });
    it("rejects when the last message is not from the user", () => {
      const r = parseChatRequest(
        body(user("hi"), assistant([{ type: "text", text: "yo" }])),
      );
      expect(r.ok).toBe(false);
    });
    it("rejects an oversized assistant message", () => {
      const r = parseChatRequest(
        body(
          user("hi", "u1"),
          assistant(
            [{ type: "text", text: "a".repeat(LIMITS.maxAssistantChars + 1) }],
            "a1",
          ),
          user("again", "u2"),
        ),
      );
      expect(r.ok).toBe(false);
    });
  });
});
