import { expect, test } from "@playwright/test";

// Primary flow: a visitor lands on the home page, opens the chat, asks about an
// order, watches the lead-check card finish, reads the answer, then asks a
// follow-up. Real browser, real production build, real /api/chat route and
// real scoreLead tool; only the language model is faked (e2e/fake-groq.mjs).
test("visitor opens the chat, gets a scored order and a reply, then a follow-up", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Chat" }).first().click();
  await expect(page).toHaveURL(/\/chat$/);

  const conversation = page.getByRole("log", { name: "Conversation" });
  await expect(conversation).toContainText("Tell me what you're looking for");

  const input = page.getByLabel("Your message");
  await input.fill("I want to place an order of 60 baskets for my business");
  await page.getByRole("button", { name: "Send" }).click();

  // Tool card walks to its final state, then the model's answer streams in.
  const card = page.getByRole("group", { name: "Lead check" });
  await expect(card).toBeVisible();
  await expect(card.getByText("Hot lead")).toBeVisible();
  await expect(conversation.getByText(/strong fit/)).toBeVisible();

  // Sending is available again, and a second turn works.
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled(); // empty input
  await input.fill("What can you make from reed?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(conversation.getByText(/Reed makes baskets/)).toBeVisible();

  // The chat saves when a turn settles (not per token), so wait for that.
  await expect(conversation).toHaveAttribute("aria-busy", "false");

  // The conversation survives a refresh.
  await page.reload();
  await expect(page.getByRole("log", { name: "Conversation" })).toContainText(
    "Reed makes baskets",
  );
});
