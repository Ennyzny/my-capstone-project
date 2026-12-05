import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { scoreLead } from "@/lib/chat/lead-score";
import { LeadScoreCard, type ScoreLeadPart } from "./LeadScoreCard";

const input = { purpose: "business", quantity: 60, timeline: "this-week", country: "DE" } as const;
const base = { type: "tool-scoreLead", toolCallId: "c1" } as const;

const streaming: ScoreLeadPart = {
  ...base,
  state: "input-streaming",
  input: { purpose: "business" },
};
const available: ScoreLeadPart = { ...base, state: "input-available", input };
const done: ScoreLeadPart = {
  ...base,
  state: "output-available",
  input,
  output: scoreLead(input),
};
const failed: ScoreLeadPart = {
  ...base,
  state: "output-error",
  input,
  errorText: "We can't deliver to US yet, so this order can't be scored.",
};

const card = (part: ScoreLeadPart, retryDisabled = false, onRetry = () => {}) =>
  render(<LeadScoreCard part={part} onRetry={onRetry} retryDisabled={retryDisabled} />);

describe("LeadScoreCard states", () => {
  it("input-streaming: says it is preparing, shows what has arrived, marks the rest pending", () => {
    card(streaming);
    expect(screen.getByRole("status")).toHaveTextContent("Preparing a lead check");
    expect(screen.getByText("For a business")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Lead check" })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Not given")).not.toBeInTheDocument(); // still arriving, not missing
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("input-available: shows the full input and that it is scoring", () => {
    card(available);
    expect(screen.getByRole("status")).toHaveTextContent("Scoring this order");
    expect(screen.getByText("60")).toBeInTheDocument();
    expect(screen.getByText("DE")).toBeInTheDocument();
    expect(screen.getByText("This week")).toBeInTheDocument();
    expect(screen.getByRole("group")).toHaveAttribute("aria-busy", "true");
  });

  it("output-available: renders a score card, not JSON", () => {
    const { container } = card(done);
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText("Hot lead")).toBeInTheDocument();
    expect(screen.getAllByRole("meter")).toHaveLength(4);
    expect(screen.getByRole("meter", { name: "Quantity score" })).toHaveAttribute("aria-valuenow", "30");
    expect(screen.getByRole("group")).toHaveAttribute("aria-busy", "false");
    expect(container.textContent).not.toMatch(/[{}]|"score"/);
  });

  it("output-available: a missing optional field reads 'Not given', not blank", () => {
    const sparse = { purpose: "personal", quantity: 1 } as const;
    card({ ...base, state: "output-available", input: sparse, output: scoreLead(sparse) });
    expect(screen.getAllByText("Not given")).toHaveLength(2);
    expect(screen.getByText("Early stage")).toBeInTheDocument();
  });

  it("output-error: an alert with the message, the input, and a working retry", async () => {
    const onRetry = vi.fn();
    card(failed, false, onRetry);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't score this order");
    expect(screen.getByText(/can't deliver to US yet/)).toBeInTheDocument();
    expect(screen.getByText("What was checked")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("output-error: retry is disabled while the assistant is still replying", () => {
    card(failed, true);
    expect(screen.getByRole("button", { name: "Try again" })).toBeDisabled();
  });

  it("output-error: a long machine-shaped error becomes the generic text", () => {
    card({ ...failed, errorText: '[{"code":"too_small","path":["quantity"]}]' });
    expect(screen.getByText(/The lead check couldn't run/)).toBeInTheDocument();
    expect(screen.queryByText(/too_small/)).not.toBeInTheDocument();
  });

  it("output-error: survives missing input (invalid tool call)", () => {
    card({ ...failed, input: undefined } as unknown as ScoreLeadPart);
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("each state sets a distinct data-state so styles and tests can tell them apart", () => {
    const seen = [streaming, available, done, failed].map((p) => {
      const { unmount, container } = card(p);
      const v = container.querySelector("[data-state]")?.getAttribute("data-state");
      unmount();
      return v;
    });
    expect(new Set(seen).size).toBe(4);
  });

  it("changing state keeps the same shell node (morph, not swap)", () => {
    const { container, rerender } = card(streaming);
    const shell = container.querySelector("[data-state]");
    rerender(<LeadScoreCard part={available} onRetry={() => {}} />);
    rerender(<LeadScoreCard part={done} onRetry={() => {}} />);
    expect(container.querySelector("[data-state]")).toBe(shell);
    expect(shell).toHaveAttribute("data-state", "output-available");
  });
});
