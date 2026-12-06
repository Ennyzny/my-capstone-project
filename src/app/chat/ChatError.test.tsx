import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChatErrorInfo } from "@/lib/chat/errors";
import { ChatError } from "./ChatError";

const info: ChatErrorInfo = { kind: "network", title: "Couldn't reach the assistant", detail: "d" };

describe("ChatError", () => {
  afterEach(() => vi.useRealTimers());

  it("fires onRetry once even if the parent keeps the card mounted", () => {
    const onRetry = vi.fn(); // does not unmount us, unlike the real parent
    render(<ChatError info={info} failedMessage="Hi" onRetry={onRetry} />);
    const button = screen.getByRole("button", { name: "Try again" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
  });

  it("truncates a long failed message to a one-line preview", () => {
    render(<ChatError info={info} failedMessage={`${"a".repeat(200)}\n\nend`} onRetry={() => {}} />);
    const line = screen.getByText(/Will resend/);
    expect(line.textContent).toMatch(/^Will resend: “a{80}…”$/);
  });

  it("omits the 'will resend' line when there is no failed message", () => {
    render(<ChatError info={info} failedMessage={undefined} onRetry={() => {}} />);
    expect(screen.queryByText(/Will (resend|answer)/)).not.toBeInTheDocument();
  });

  it("rate limit: disabled with a visible countdown, enabled after the wait", () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();
    render(
      <ChatError
        info={{ kind: "rate-limit", title: "Slow", detail: "d", retryAfterSeconds: 2 }}
        failedMessage="Hi"
        onRetry={onRetry}
      />,
    );
    const button = screen.getByRole("button", { name: /Try again/ });
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("in 2s");
    fireEvent.click(button);
    expect(onRetry).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
