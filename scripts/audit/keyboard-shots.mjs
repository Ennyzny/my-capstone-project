// Usage: node scripts/audit/keyboard-shots.mjs <base-url> <out-dir> [--chat]
// Screenshots of keyboard-only states. No mouse is used to reach any of them.
// --chat also drives the chat (needs a model that streams slowly: the e2e fake Groq on a local build).
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [base, out] = process.argv.slice(2);
const withChat = process.argv.includes("--chat");
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await b.newContext({ viewport: { width: 1000, height: 640 }, colorScheme: "light" });
const p = await ctx.newPage();
const shot = (name) => p.screenshot({ path: `${out}/${name}.png` });
const tab = async (n = 1) => { for (let i = 0; i < n; i++) await p.keyboard.press("Tab"); };

await p.goto(base + "/", { waitUntil: "networkidle" });
await tab(1); await shot("01-first-tab-stop-home");
await tab(2); await shot("02-nav-focus-ring");
await p.goto(base + "/", { waitUntil: "networkidle" });
await tab(9); await shot("03-cta-link-focus");

await p.goto(base + "/contact", { waitUntil: "networkidle" });
await p.locator("#name").focus(); await tab(3); await p.keyboard.press("Enter");
await p.waitForTimeout(700); await shot("04-contact-empty-submit-focus-first-error");

const dark = await b.newContext({ viewport: { width: 1000, height: 640 }, colorScheme: "dark" });
const dp = await dark.newPage();
await dp.goto(base + "/contact", { waitUntil: "networkidle" });
await dp.screenshot({ path: `${out}/05-contact-dark-contrast.png` });

if (withChat) {
  await p.goto(base + "/chat", { waitUntil: "networkidle" });
  await p.locator("#chat-input").focus();
  await p.keyboard.type("slow answer please"); await p.keyboard.press("Enter");
  await p.waitForTimeout(1800); await tab(1); await shot("06-chat-streaming-stop-focused");
  await p.keyboard.press("Enter"); await p.waitForTimeout(500); await shot("07-chat-after-keyboard-stop");
  await p.goto(base + "/viewer", { waitUntil: "networkidle" });
  const c = p.getByRole("img", { name: /arrow keys/ });
  await c.waitFor({ timeout: 15000 }); await c.focus();
  await p.keyboard.press("ArrowRight"); await p.keyboard.press("ArrowRight"); await p.keyboard.press("ArrowUp");
  await p.waitForTimeout(500); await shot("08-viewer-keyboard-orbit-focus");
}
await b.close();
