import { describe, expect, it } from "vitest";
import { parseStoredMessages } from "./storage";

const msg = (role: string, text: string, id = role + text) => ({
  id,
  role,
  parts: [{ type: "text", text }],
});

describe("parseStoredMessages", () => {
  it("round-trips a normal conversation, including a trailing assistant reply", () => {
    const stored = [msg("user", "hi"), msg("assistant", "hello")];
    const out = parseStoredMessages(JSON.stringify(stored));
    expect(out.map((m) => m.role)).toEqual(["user", "assistant"]);
  });
  it.each([null, "", "not json", "{}", "42", "null"])(
    "returns an empty chat for %j",
    (raw) => {
      expect(parseStoredMessages(raw)).toEqual([]);
    },
  );
  it("returns an empty chat if any message is malformed", () => {
    const raw = JSON.stringify([msg("user", "hi"), { role: "user" }]);
    expect(parseStoredMessages(raw)).toEqual([]);
  });
  it("drops non-text parts from stored messages", () => {
    const raw = JSON.stringify([
      msg("user", "hi"),
      {
        id: "a",
        role: "assistant",
        parts: [{ type: "reasoning", text: "x" }, { type: "text", text: "yo" }],
      },
    ]);
    const out = parseStoredMessages(raw);
    expect(out[1].parts).toEqual([{ type: "text", text: "yo" }]);
  });
});
