import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown } from "./markdown";

describe("parseInline", () => {
  it("parses complete bold and code", () => {
    expect(parseInline("a **b** `c` d")).toEqual([
      { type: "text", text: "a " },
      { type: "bold", text: "b" },
      { type: "text", text: " " },
      { type: "code", text: "c" },
      { type: "text", text: " d" },
    ]);
  });
  it("leaves a dangling ** as literal text while streaming", () => {
    expect(parseInline("this is **impor")).toEqual([
      { type: "text", text: "this is **impor" },
    ]);
  });
  it("leaves a dangling backtick as literal text", () => {
    expect(parseInline("use `npm")).toEqual([{ type: "text", text: "use `npm" }]);
  });
  it("handles empty input", () => {
    expect(parseInline("")).toEqual([]);
  });
});

describe("parseMarkdown", () => {
  it("splits paragraphs on blank lines", () => {
    const b = parseMarkdown("one\n\ntwo");
    expect(b.map((x) => x.type)).toEqual(["paragraph", "paragraph"]);
  });
  it("treats an unclosed code fence as an open code block", () => {
    const b = parseMarkdown("intro\n\n```ts\nconst a = 1;\nconst b");
    expect(b[1]).toEqual({
      type: "code",
      language: "ts",
      text: "const a = 1;\nconst b",
      closed: false,
    });
  });
  it("marks a finished fence as closed", () => {
    const b = parseMarkdown("```\nx\n```\nafter");
    expect(b[0]).toMatchObject({ type: "code", closed: true, text: "x" });
    expect(b[1].type).toBe("paragraph");
  });
  it("does not format markdown inside code fences", () => {
    const b = parseMarkdown("```\n**not bold**\n```");
    expect(b[0]).toMatchObject({ type: "code", text: "**not bold**" });
  });
  it("parses bullet and numbered lists as separate lists", () => {
    const b = parseMarkdown("- a\n- b\n1. c\n2. d");
    expect(b.map((x) => x.type)).toEqual(["list", "list"]);
    expect(b[0]).toMatchObject({ ordered: false });
    expect(b[1]).toMatchObject({ ordered: true });
  });
  it("never produces HTML: angle brackets stay as text", () => {
    const b = parseMarkdown("<script>alert(1)</script>");
    expect(b[0]).toEqual({
      type: "paragraph",
      inline: [{ type: "text", text: "<script>alert(1)</script>" }],
    });
  });
  it("returns no blocks for empty or whitespace input", () => {
    expect(parseMarkdown("")).toEqual([]);
    expect(parseMarkdown("  \n \n")).toEqual([]);
  });
});
