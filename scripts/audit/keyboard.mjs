// Usage: node scripts/audit/keyboard.mjs <base-url> [shotsDir]
// Keyboard-only pass: no mouse, only Tab / Shift+Tab / Enter / Space / Escape.
// Prints the tab order and whether each stop has a visible focus indicator.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [base, shots] = process.argv.slice(2);
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();

const describe = () => page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
  const shadow = cs.boxShadow !== "none";
  const name = el.getAttribute("aria-label") || el.innerText?.trim().slice(0, 30) || el.id || el.tagName;
  return { tag: el.tagName.toLowerCase(), name, visibleFocus: outline || shadow, outline: `${cs.outlineWidth} ${cs.outlineStyle}` };
});

async function tabThrough(path, max = 14) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  console.log(`\n== ${path}`);
  const seen = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const d = await describe();
    if (!d) break;
    seen.push(d);
    console.log(`${String(i + 1).padStart(2)}. <${d.tag}> "${d.name}" focus-indicator=${d.visibleFocus ? "yes" : "NO"} (${d.outline})`);
  }
  return seen;
}
for (const p of ["/", "/products", "/contact"]) await tabThrough(p);

// Contact form by keyboard: submit empty -> focus lands on first invalid field?
await page.goto(base + "/contact", { waitUntil: "networkidle" });
await page.locator("#name").focus();
await page.keyboard.press("Tab"); await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
await page.keyboard.press("Enter");
await page.waitForTimeout(800);
console.log("\ncontact: after empty submit by keyboard, focus =", JSON.stringify(await describe()));

// Chat primary flow by keyboard only.
await page.goto(base + "/", { waitUntil: "networkidle" });
let hops = 0;
while (hops++ < 12) {
  await page.keyboard.press("Tab");
  const d = await describe();
  if (d?.name === "Chat") break;
}
await page.keyboard.press("Enter");
await page.waitForURL(/\/chat$/);
console.log("\nchat: reached /chat with keyboard only (Tab to 'Chat' link + Enter)");
await tabThrough("/chat", 8);
await page.locator("#chat-input").focus();
await page.keyboard.type("What can you make from reed?");
await page.keyboard.press("Enter");
await page.waitForTimeout(150);
console.log("after Enter, status region:", JSON.stringify(await page.getByRole("status").first().textContent()));
await page.keyboard.press("Tab");
console.log("next Tab stop while/after streaming:", JSON.stringify(await describe()));
await page.waitForTimeout(2500);
console.log("reply:", (await page.getByRole("log").innerText()).slice(-90).replace(/\n/g, " "));
await browser.close();
