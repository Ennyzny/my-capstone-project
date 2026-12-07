// Usage: node scripts/audit/wave.mjs <base-url> <out-dir>
// Opens the public WAVE web tool (wave.webaim.org) for each page and screenshots the report.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
const p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
for (const [name, path] of [["home", "/"], ["contact", "/contact"], ["chat", "/chat"], ["viewer", "/viewer"]]) {
  await p.goto(`https://wave.webaim.org/report#/${base}${path}`);
  await p.waitForTimeout(12000);
  await p.screenshot({ path: `${out}/${name}.png` });
}
await b.close();
