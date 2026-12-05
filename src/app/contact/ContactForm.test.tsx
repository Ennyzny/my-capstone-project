import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ContactForm } from "./ContactForm";
import { evaluateSubmission, type ContactFormState } from "@/lib/contact/state";
import { LIMITS } from "@/lib/contact/validation";

// Replace the server action with the same pure server-side logic, run in-process.
// Optionally delayed so the pending state can be observed.
let delayMs = 0;
vi.mock("./actions", () => ({
  submitContact: async (previous: ContactFormState, data: FormData) => {
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
    return evaluateSubmission(previous, data);
  },
}));

const setup = () => ({ user: userEvent.setup(), ...render(<ContactForm />) });

describe("ContactForm", () => {
  it("labels every field", () => {
    setup();
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toBeInTheDocument();
  });

  it("limits input length to the validator limits", () => {
    setup();
    expect(screen.getByLabelText("Name")).toHaveAttribute("maxlength", String(LIMITS.name.max));
    expect(screen.getByLabelText("Email")).toHaveAttribute("maxlength", String(LIMITS.email.max));
    expect(screen.getByLabelText("Message")).toHaveAttribute("maxlength", String(LIMITS.message.max));
  });

  it("shows three linked errors and focuses Name on an empty submit", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /send message/i }));

    const name = await screen.findByLabelText("Name");
    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(3));
    expect(name).toHaveFocus();
    for (const label of ["Name", "Email", "Message"]) {
      const field = screen.getByLabelText(label);
      expect(field).toHaveAttribute("aria-invalid", "true");
      const errorId = field.getAttribute("aria-describedby");
      expect(errorId).toBeTruthy();
      expect(document.getElementById(errorId as string)).toHaveAttribute("role", "alert");
    }
  });

  it("focuses the first invalid field, not always Name", async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText("Name"), "Al");
    await user.type(screen.getByLabelText("Email"), "a@b");
    await user.type(screen.getByLabelText("Message"), "1234567890");
    await user.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveFocus());
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("preserves typed values after a failed submit", async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText("Name"), "A");
    await user.type(screen.getByLabelText("Email"), "a@b");
    await user.type(screen.getByLabelText("Message"), "short");
    await user.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(3));
    expect(screen.getByLabelText("Name")).toHaveValue("A");
    expect(screen.getByLabelText("Email")).toHaveValue("a@b");
    expect(screen.getByLabelText("Message")).toHaveValue("short");
  });

  it("re-focuses on a second failed submit", async () => {
    const { user } = setup();
    const button = screen.getByRole("button", { name: /send message/i });
    await user.click(button);
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveFocus());
    await user.click(button); // focus moves to the button, then back again
    await waitFor(() => expect(screen.getByLabelText("Name")).toHaveFocus());
  });

  it("announces success, clears the fields and has no errors", async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText("Name"), "Al");
    await user.type(screen.getByLabelText("Email"), "a@b.co");
    await user.type(screen.getByLabelText("Message"), "1234567890");
    await user.click(screen.getByRole("button", { name: /send message/i }));

    const status = await screen.findByText(/not delivered/i);
    expect(status).toHaveAttribute("role", "status");
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });

  it("disables the submit button while sending", async () => {
    delayMs = 150;
    try {
      const { user } = setup();
      await user.type(screen.getByLabelText("Name"), "Al");
      await user.type(screen.getByLabelText("Email"), "a@b.co");
      await user.type(screen.getByLabelText("Message"), "1234567890");
      await user.click(screen.getByRole("button", { name: /send message/i }));

      expect(await screen.findByRole("button", { name: /sending/i })).toBeDisabled();
      await screen.findByText(/not delivered/i);
      expect(screen.getByRole("button", { name: /send message/i })).toBeEnabled();
    } finally {
      delayMs = 0;
    }
  });
});
