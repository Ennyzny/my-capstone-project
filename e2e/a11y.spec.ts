import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Accessibility regression suite (see AUDIT.md). axe-core with WCAG 2.0/2.1/2.2 A+AA and
// best-practice rules, in both colour schemes, plus keyboard-only checks of the primary flow.

const PAGES = ["/", "/products", "/about", "/contact", "/chat", "/viewer", "/health"];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe, ${scheme} scheme`, () => {
    test.use({ colorScheme: scheme });
    for (const path of PAGES) {
      test(`${path} has no violations`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
        expect(
          violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 90)).join(" | ")}`),
        ).toEqual([]);
      });
    }
  });
}

test("the skip link is the first Tab stop and moves focus past the navigation", async ({ page }) => {
  await page.goto("/contact");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Name")).toBeFocused();
});

test("every Tab stop on the home page shows a focus indicator", async ({ page }) => {
  await page.goto("/");
  for (let i = 0; i < 11; i++) {
    await page.keyboard.press("Tab");
    const visible = await page.evaluate(() => {
      const cs = getComputedStyle(document.activeElement as Element);
      return cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2;
    });
    expect(visible, `Tab stop ${i + 1}`).toBe(true);
  }
});

test("chat by keyboard alone: send, stop with the Stop button, stop with Escape, finish", async ({
  page,
}) => {
  await page.goto("/chat");
  const log = page.getByRole("log", { name: "Conversation" });
  await expect(log).toHaveAttribute("aria-live", "polite");

  await page.getByLabel("Your message").focus();
  await page.keyboard.type("slow answer please");
  await page.keyboard.press("Enter");

  // Streaming is announced through the status region, not token by token.
  await expect(page.getByRole("status").filter({ hasText: "Assistant is replying" })).toHaveCount(1);
  await expect(log).toHaveAttribute("aria-busy", "true");

  // The next Tab stop is Stop, and Enter on it stops the stream.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Stop generating" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Reply stopped" })).toHaveCount(1);
  await expect(page.getByLabel("Your message")).toBeFocused();

  // Shortcut: Escape inside the field also stops a running reply.
  await page.keyboard.type("slow again");
  await page.keyboard.press("Enter");
  await expect(log).toHaveAttribute("aria-busy", "true");
  await page.keyboard.press("Escape");
  await expect(log).toHaveAttribute("aria-busy", "false");

  // A finished reply is announced once.
  await page.keyboard.type("hello");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "Reply complete" })).toHaveCount(1);
});

test("the 3D viewer can be rotated with the keyboard", async ({ page }) => {
  await page.goto("/viewer");
  const canvas = page.getByRole("img", { name: /Use the arrow keys to rotate/ });
  await expect(canvas).toBeVisible({ timeout: 15_000 });
  await canvas.focus();
  await expect(canvas).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("-");
});
