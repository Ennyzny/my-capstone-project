import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Disclosure } from "./Disclosure";
import { Modal } from "./Modal";
import { Tabs } from "./Tabs";

const ITEMS = [
  { id: "a", label: "Alpha", content: "alpha body" },
  { id: "b", label: "Beta", content: "beta body" },
  { id: "c", label: "Gamma", content: "gamma body" },
];

describe("Disclosure", () => {
  it("toggles aria-expanded with Enter and Space and hides content", async () => {
    const user = userEvent.setup();
    render(<Disclosure summary="More">secret</Disclosure>);
    const button = screen.getByRole("button", { name: /more/i });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("secret")).not.toBeVisible();

    await user.tab();
    await user.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("secret")).toBeVisible();

    await user.keyboard(" ");
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("points aria-controls at the content region", () => {
    render(<Disclosure summary="More">secret</Disclosure>);
    const button = screen.getByRole("button");
    const id = button.getAttribute("aria-controls");
    expect(id).toBeTruthy();
    expect(document.getElementById(id as string)).toHaveTextContent("secret");
  });
});

describe("Tabs", () => {
  it("wires roles, selection and roving tabindex", () => {
    render(<Tabs items={ITEMS} label="Letters" />);
    expect(screen.getByRole("tablist", { name: "Letters" })).toBeInTheDocument();
    const [alpha, beta] = screen.getAllByRole("tab");
    expect(alpha).toHaveAttribute("aria-selected", "true");
    expect(alpha).toHaveAttribute("tabindex", "0");
    expect(beta).toHaveAttribute("aria-selected", "false");
    expect(beta).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Alpha");
  });

  it("arrows move focus and selection, wrapping; Home/End jump", async () => {
    const user = userEvent.setup();
    render(<Tabs items={ITEMS} label="Letters" />);
    await user.tab();
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Beta" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("beta body");

    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Gamma" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Gamma" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveFocus();
  });

  it("Tab from the tablist lands on the panel, not the next tab", async () => {
    const user = userEvent.setup();
    render(<Tabs items={ITEMS} label="Letters" />);
    await user.tab();
    await user.tab();
    expect(screen.getByRole("tabpanel")).toHaveFocus();
  });
});

function ModalHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <button>Background</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Confirm">
        <input aria-label="Name" />
        <button onClick={() => setOpen(false)}>Done</button>
      </Modal>
    </>
  );
}

describe("Modal", () => {
  it("is a named modal dialog and focuses its first control", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Confirm" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByLabelText("Name")).toHaveFocus();
  });

  it("traps Tab and Shift+Tab inside the dialog", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    const input = screen.getByLabelText("Name");
    const done = screen.getByRole("button", { name: "Done" });

    await user.tab();
    expect(done).toHaveFocus();
    await user.tab();
    expect(input).toHaveFocus();
    await user.tab({ shift: true });
    expect(done).toHaveFocus();
  });

  it("makes the background inert", async () => {
    const user = userEvent.setup();
    const { container } = render(<ModalHarness />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(container).toHaveAttribute("inert");
    await user.keyboard("{Escape}");
    expect(container).not.toHaveAttribute("inert");
  });

  it("closes on Escape and returns focus to the opener", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    const opener = screen.getByRole("button", { name: "Open" });
    await user.click(opener);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("returns focus to the opener when closed by a button", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    const opener = screen.getByRole("button", { name: "Open" });
    await user.click(opener);
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(opener).toHaveFocus();
  });
});
