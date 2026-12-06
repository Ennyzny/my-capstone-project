import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ChatRouteError from "@/app/chat/error";
import GlobalError from "@/app/global-error";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/app/globals.css", () => ({}));

describe("route error boundaries", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("chat boundary: names the failure, shows the digest, retry fires once", () => {
    const retry = vi.fn();
    const error = Object.assign(new Error("secret internals"), { digest: "abc123" });
    render(<ChatRouteError error={error} retry={retry} />);

    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't load the chat");
    expect(screen.getByRole("alert")).toHaveTextContent("Reference: abc123");
    expect(screen.queryByText(/secret internals/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");

    const button = screen.getByRole("button", { name: "Try again" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("copes with a thrown value that is not an Error", () => {
    render(<ChatRouteError error="a string" retry={() => {}} />);
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't load the chat");
  });

  it("does not log the error message (it may contain user input)", () => {
    render(<ChatRouteError error={new Error("my email is a@b.c")} retry={() => {}} />);
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain("a@b.c");
  });

  it("global boundary renders its own document and retries", () => {
    const retry = vi.fn();
    render(<GlobalError error={new Error("x")} retry={retry} />, {
      container: document.documentElement,
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
