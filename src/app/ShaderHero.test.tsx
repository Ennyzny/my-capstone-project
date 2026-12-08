import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ShaderHero } from "./ShaderHero";

class NoopObserver {
  observe() {}
  disconnect() {}
  unobserve() {}
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoopObserver);
  vi.stubGlobal("IntersectionObserver", NoopObserver);
  vi.stubGlobal(
    "matchMedia",
    () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  );
});

describe("ShaderHero without WebGL (jsdom has none)", () => {
  it("falls back to the CSS gradient and still shows the real content", async () => {
    render(<ShaderHero />);
    expect(screen.getByRole("heading", { level: 1, name: "EkoTrstika" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See products" })).toHaveAttribute("href", "/products");
    expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
    expect(await screen.findByTestId("shader-hero")).toHaveAttribute("data-state", "fallback");
  });

  it("hides the canvas from assistive tech", () => {
    render(<ShaderHero />);
    expect(screen.getByTestId("shader-canvas")).toHaveAttribute("aria-hidden", "true");
  });
});
