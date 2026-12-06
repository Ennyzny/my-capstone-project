import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StatefulButton } from "./StatefulButton";

const LABELS = {
  idle: "Send message",
  loading: "Sending",
  success: "Sent",
  error: "Failed, retry",
};

function deferred() {
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const button = () => screen.getByRole("button");

describe("StatefulButton", () => {
  it("starts idle and exposes only the active label as its name", () => {
    render(<StatefulButton labels={LABELS} onAction={async () => {}} />);
    expect(button()).toHaveAccessibleName("Send message");
    expect(button()).toHaveAttribute("data-status", "idle");
  });

  it("goes loading, success, then back to idle", async () => {
    const user = userEvent.setup();
    const d = deferred();
    render(
      <StatefulButton
        labels={LABELS}
        onAction={() => d.promise}
        resetAfterMs={20}
      />,
    );
    await user.click(button());
    expect(button()).toHaveAttribute("data-status", "loading");
    expect(button()).toHaveAttribute("aria-busy", "true");
    expect(button()).toHaveAccessibleName("Sending");

    await act(async () => d.resolve());
    expect(button()).toHaveAttribute("data-status", "success");
    expect(screen.getByRole("status")).toHaveTextContent("Sent");

    await waitFor(() =>
      expect(button()).toHaveAttribute("data-status", "idle"),
    );
  });

  it("shows a retry label on failure and retries on the next click", async () => {
    const user = userEvent.setup();
    const onAction = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("nope"))
      .mockResolvedValueOnce(undefined);
    render(<StatefulButton labels={LABELS} onAction={onAction} />);

    await user.click(button());
    await waitFor(() =>
      expect(button()).toHaveAttribute("data-status", "error"),
    );
    expect(button()).toHaveAccessibleName("Failed, retry");

    await user.click(button());
    await waitFor(() =>
      expect(button()).toHaveAttribute("data-status", "success"),
    );
    expect(onAction).toHaveBeenCalledTimes(2);
  });

  it("treats a synchronous throw as an error", async () => {
    const user = userEvent.setup();
    render(
      <StatefulButton
        labels={LABELS}
        onAction={() => {
          throw new Error("boom");
        }}
      />,
    );
    await user.click(button());
    await waitFor(() =>
      expect(button()).toHaveAttribute("data-status", "error"),
    );
  });

  it("ignores spam clicks while loading", async () => {
    const user = userEvent.setup();
    const d = deferred();
    const onAction = vi.fn(() => d.promise);
    render(<StatefulButton labels={LABELS} onAction={onAction} />);

    await user.tripleClick(button());
    await user.click(button());
    expect(onAction).toHaveBeenCalledTimes(1);
    await act(async () => d.resolve());
  });

  it("keeps focus on the button while loading", async () => {
    const user = userEvent.setup();
    const d = deferred();
    render(<StatefulButton labels={LABELS} onAction={() => d.promise} />);
    await user.tab();
    await user.keyboard("{Enter}");
    expect(button()).toHaveFocus();
    expect(button()).toHaveAttribute("data-status", "loading");
    await act(async () => d.resolve());
  });

  it("activates with Space as well as Enter", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn(async () => {});
    render(
      <StatefulButton labels={LABELS} onAction={onAction} resetAfterMs={5} />,
    );
    await user.tab();
    await user.keyboard(" ");
    await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  });

  it("does nothing when disabled", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn(async () => {});
    render(<StatefulButton labels={LABELS} onAction={onAction} disabled />);
    expect(button()).toBeDisabled();
    await user.click(button());
    expect(onAction).not.toHaveBeenCalled();
  });

  it("does not update state after unmount", async () => {
    const user = userEvent.setup();
    const d = deferred();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(
      <StatefulButton labels={LABELS} onAction={() => d.promise} />,
    );
    await user.click(button());
    unmount();
    await act(async () => d.resolve());
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
