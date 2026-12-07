// Usage: node scripts/audit/shoot-reports.mjs <reports-dir> <out-dir>
// Renders the score header of each Lighthouse HTML report to a PNG (the "screenshot" evidence).
import { chromium } from "@playwright/test";
import { readdirSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const [dir, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
const p = await (await b.newContext({ viewport: { width: 1000, height: 900 } })).newPage();
for (const f of readdirSync(dir).filter((x) => x.endsWith(".report.html"))) {
  await p.goto(pathToFileURL(resolve(dir, f)).href);
  await p.waitForSelector(".lh-scores-header");
  await p.screenshot({ path: `${out}/${f.replace(".report.html", "")}.png`, clip: { x: 0, y: 0, width: 1000, height: 600 } });
}
await b.close();
