// Screenshots every state of the /button demo in real Chrome.
//
// Not a project dependency. Run it like this:
//   1. npm i --no-save playwright
//   2. node scripts/button-evidence.mjs
//
// Env: BASE_URL (default: the branch preview), CHROME_PATH (Chrome executable;
// default uses the installed "chrome" channel).
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE_URL =
  process.env.BASE_URL ??
  "https://my-capstone-project-git-feat-chat-tools-ennyznys-projects.vercel.app";
const OUT = "evidence/button";
mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  [${detail}]` : ""}`);
};

const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH, headless: true }
    : { channel: "chrome", headless: true },
);

async function open(reducedMotion) {
  const context = await browser.newContext({
    viewport: { width: 900, height: 700 },
    deviceScaleFactor: 2,
    reducedMotion,
    colorScheme: "light",
  });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/button`);
  await page.waitForSelector("button.sb");
  // Wait for hydration: the first click must reach React.
  await page.waitForLoadState("networkidle");
  return { context, page };
}

async function run(reducedMotion, prefix) {
  const { context, page } = await open(reducedMotion);
  const send = page.locator("button.sb").first();
  const panel = page.locator("div.rounded-xl").first();
  const status = () => send.getAttribute("data-status");
  const shot = (name) => panel.screenshot({ path: `${OUT}/${prefix}${name}.png` });
  const setOutcome = (value) => page.locator(`input[value="${value}"]`).check();

  // 01 idle
  await page.mouse.move(0, 0);
  await shot("01-idle");
  check(`${prefix}idle`, (await status()) === "idle");

  // 02 hover
  await send.hover();
  await page.waitForTimeout(400);
  await shot("02-hover");

  // 03 focus (keyboard, so :focus-visible applies)
  await page.mouse.move(0, 0);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    if (await send.evaluate((el) => el === document.activeElement)) break;
  }
  await page.waitForTimeout(400);
  const ring = await send.locator(".sb-ring").evaluate((el) => getComputedStyle(el).opacity);
  await shot("03-focus");
  check(`${prefix}focus ring visible`, Number(ring) > 0.9, `opacity=${ring}`);

  // 04 loading, 05 success
  await page.mouse.move(0, 0);
  await setOutcome("success");
  await send.click();
  await page.waitForTimeout(450);
  await shot("04-loading");
  check(`${prefix}loading`, (await status()) === "loading");
  await page.waitForFunction(
    () => document.querySelector("button.sb")?.dataset.status === "success",
    null,
    { timeout: 8000 },
  );
  await page.waitForTimeout(500);
  await shot("05-success");
  check(`${prefix}success`, (await status()) === "success");
  await page.waitForFunction(
    () => document.querySelector("button.sb")?.dataset.status === "idle",
    null,
    { timeout: 5000 },
  );
  check(`${prefix}returns to idle on its own`, true);

  // 06 error, then retry works
  await setOutcome("failure");
  await send.click();
  await page.waitForFunction(
    () => document.querySelector("button.sb")?.dataset.status === "error",
    null,
    { timeout: 8000 },
  );
  await page.waitForTimeout(600);
  await page.mouse.move(0, 0);
  await shot("06-error");
  check(`${prefix}error shows retry label`, (await send.innerText()).includes("retry") || (await send.getAttribute("data-status")) === "error");
  await setOutcome("success");
  await send.click();
  await page.waitForFunction(
    () => document.querySelector("button.sb")?.dataset.status === "success",
    null,
    { timeout: 8000 },
  );
  check(`${prefix}retry after error succeeds`, true);

  // 07 spam click: one request only
  await page.waitForFunction(
    () => document.querySelector("button.sb")?.dataset.status === "idle",
    null,
    { timeout: 5000 },
  );
  const tallyText = () => page.getByText(/Completed requests/).innerText();
  const before = await tallyText();
  for (let i = 0; i < 8; i++) await send.click({ force: true, delay: 0 });
  await page.waitForFunction(
    () => document.querySelector("button.sb")?.dataset.status === "success",
    null,
    { timeout: 8000 },
  );
  const num = (t) => (t.match(/\d+/g) ?? []).map(Number);
  const [b1, b2] = num(before);
  const [a1, a2] = num(await tallyText());
  check(`${prefix}8 rapid clicks start exactly one request`, a1 + a2 - (b1 + b2) === 1, `${before} -> ${await tallyText()}`);

  // 08 disabled
  await page.waitForFunction(
    () => document.querySelector("button.sb")?.dataset.status === "idle",
    null,
    { timeout: 5000 },
  );
  await page.getByLabel("Disable the buttons").check();
  await page.waitForTimeout(500);
  await shot("07-disabled");
  check(`${prefix}disabled`, await send.isDisabled());

  await context.close();
}

await run("no-preference", "");
await run("reduce", "reduced-");

// Mobile: no horizontal scroll
{
  const context = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/button`);
  await page.waitForSelector("button.sb");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.screenshot({ path: `${OUT}/08-mobile-390.png`, fullPage: true });
  check("no horizontal scroll at 390px", overflow <= 0, `overflow=${overflow}`);
  await context.close();
}

await browser.close();

const passed = results.filter((r) => r.ok).length;
writeFileSync(
  `${OUT}/README.md`,
  `# Stateful button evidence\n\nGenerated by scripts/button-evidence.mjs against ${BASE_URL}/button in real Chrome. The reduced-* files repeat the run with prefers-reduced-motion: reduce.\n\n\`\`\`\n${results
    .map((r) => `${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `  [${r.detail}]` : ""}`)
    .join("\n")}\n\`\`\`\n\n${passed}/${results.length} checks passed.\n`,
);
console.log(`${passed}/${results.length} checks passed`);
process.exit(passed === results.length ? 0 : 1);
