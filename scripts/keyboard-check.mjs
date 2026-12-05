// Real-browser keyboard check for /playground (modal, tabs, disclosure).
// Sends real key presses only; it never uses the mouse.
//
// Not a project dependency. Run it like this:
//   1. npm run dev                       (serves http://localhost:3000)
//   2. npm i --no-save playwright
//   3. node scripts/keyboard-check.mjs
//
// Env: BASE_URL (default http://localhost:3000), CHROME_PATH (path to a
// Chrome/Chromium executable; default uses the installed "chrome" channel),
// RECORD=1 to save a video to ./keyboard-check-video (needs
// `npx playwright install ffmpeg` once).
import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const results = [];

function check(name, ok, detail = "") {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  [${detail}]` : ""}`);
}

const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH, headless: true }
    : { channel: "chrome", headless: true },
);
const context = await browser.newContext({
  viewport: { width: 1000, height: 800 },
  ...(process.env.RECORD
    ? { recordVideo: { dir: "keyboard-check-video", size: { width: 1000, height: 800 } } }
    : {}),
});
const page = await context.newPage();
await page.goto(`${BASE_URL}/playground`);
await page.waitForSelector("text=Open dialog");

const pause = () => page.waitForTimeout(process.env.RECORD ? 700 : 100);
const active = () =>
  page.evaluate(() => {
    const a = document.activeElement;
    if (!a) return "none";
    const name = a.getAttribute("aria-label") || a.textContent || "";
    return `${a.tagName}:${a.getAttribute("role") ?? ""}:${name.trim().slice(0, 25)}`;
  });
const focusInDialog = () =>
  page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')));
const expanded = () =>
  page.getByRole("button", { name: /What is reed/ }).getAttribute("aria-expanded");

try {
  // The site header comes first in the Tab order.
  let tabs = 0;
  while (!(await active()).includes("Open dialog") && tabs < 20) {
    await page.keyboard.press("Tab");
    tabs++;
    await pause();
  }
  check(`Tab reaches 'Open dialog' (after ${tabs} Tabs)`, (await active()).includes("Open dialog"), await active());

  await page.keyboard.press("Enter");
  await pause();
  check("Enter opens the dialog", await page.getByRole("dialog", { name: "Delete this product?" }).isVisible());
  check("Focus moved into the dialog", await focusInDialog(), await active());

  const seen = [];
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    seen.push(await active());
    await pause();
  }
  check("Focus stays in dialog after 5 Tabs (trap)", await focusInDialog(), seen.join(" > "));
  await page.keyboard.press("Shift+Tab");
  check("Shift+Tab stays in dialog", await focusInDialog());

  await page.keyboard.press("Escape");
  await pause();
  check("Escape closes the dialog", (await page.getByRole("dialog").count()) === 0);
  check("Focus returned to 'Open dialog'", (await active()).includes("Open dialog"), await active());

  await page.keyboard.press("Tab");
  check("Tab reaches the selected tab 'Reed'", (await active()).includes("tab:Reed"), await active());
  await page.keyboard.press("ArrowRight");
  check(
    "ArrowRight selects and focuses 'Care'",
    (await page.getByRole("tab", { name: "Care" }).getAttribute("aria-selected")) === "true" &&
      (await active()).includes("Care"),
  );
  await page.keyboard.press("End");
  check("End -> 'Shipping'", (await active()).includes("Shipping"));
  await page.keyboard.press("ArrowRight");
  check("ArrowRight wraps to 'Reed'", (await active()).includes("Reed"));
  await page.keyboard.press("ArrowLeft");
  check("ArrowLeft wraps to 'Shipping'", (await active()).includes("Shipping"));
  await page.keyboard.press("Home");
  check("Home -> 'Reed'", (await active()).includes("Reed"));
  await page.keyboard.press("Tab");
  check("Tab from the tablist lands on the tabpanel", (await active()).includes("tabpanel"), await active());

  await page.keyboard.press("Tab");
  check("Tab reaches the disclosure button", (await active()).includes("What is reed made into?"), await active());
  await page.keyboard.press("Enter");
  check("Enter expands the disclosure", (await expanded()) === "true");
  await page.keyboard.press("Space");
  check("Space collapses the disclosure", (await expanded()) === "false");
} finally {
  await context.close();
  await browser.close();
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
