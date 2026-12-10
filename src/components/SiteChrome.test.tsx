import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NavLinks } from "./NavLinks";
import { NAV_LINKS } from "./nav-links";
import { PlaceholderPage } from "./PlaceholderPage";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

describe("NavLinks", () => {
  it("renders one link per route, in order", () => {
    pathname.current = "/";
    render(<NavLinks />);
    const links = screen.getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(NAV_LINKS.map((l) => l.href));
  });

  it("marks only the current page with aria-current", () => {
    pathname.current = "/chat";
    render(<NavLinks />);
    expect(screen.getByRole("link", { name: "Chat" })).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("link").filter((a) => a.hasAttribute("aria-current"))).toHaveLength(1);
  });

  it("does not mark Home as current on other pages", () => {
    pathname.current = "/contact";
    render(<NavLinks />);
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("marks Home as current only on the root", () => {
    pathname.current = "/";
    render(<NavLinks />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  });
});

describe("SiteHeader", () => {
  it("has a logo link home and a labelled Main navigation", () => {
    pathname.current = "/";
    render(<SiteHeader />);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "EkoTrstika" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
  });
});

describe("SiteFooter", () => {
  it("renders a contentinfo landmark", () => {
    render(<SiteFooter />);
    expect(screen.getByRole("contentinfo")).toHaveTextContent("EkoTrstika");
  });
});

describe("PlaceholderPage", () => {
  it("shows the title, the description and a way forward to the chat", () => {
    render(<PlaceholderPage title="Products" description="Coming soon." />);
    expect(screen.getByRole("heading", { level: 1, name: "Products" })).toBeInTheDocument();
    expect(screen.getByText("Coming soon.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ask the assistant" })).toHaveAttribute("href", "/chat");
  });
});
