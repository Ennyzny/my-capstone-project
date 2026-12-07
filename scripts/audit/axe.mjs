// Usage: node scripts/audit/axe.mjs <base-url> <out.json>
// axe-core (the engine behind many WAVE-style checks) on every key page, in light and
// dark colour schemes, at phone and desktop widths. WCAG 2.0/2.1 A+AA and best-practice rules.
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFileSync } from "node:fs";

const [base, out] = process.argv.slice(2);
const paths = ["/", "/products", "/about", "/contact", "/chat", "/viewer", "/health"];
const schemes = ["light", "dark"];
const sizes = [{ name: "375", width: 375, height: 800 }, { name: "1280", width: 1280, height: 900 }];
const browser = await chromium.launch({ channel: "chrome" });
const results = [];
for (const scheme of schemes) for (const size of sizes) {
  const ctx = await browser.newContext({ colorScheme: scheme, viewport: size });
  for (const path of paths) {
    const page = await ctx.newPage();
    await page.goto(base + path, { waitUntil: "networkidle" });
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    results.push({ path, scheme, size: size.name, violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => n.html.slice(0, 160)) })) });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
writeFileSync(out, JSON.stringify(results, null, 2));
let total = 0;
for (const r of results) for (const v of r.violations) { total += v.nodes.length; console.log(`${r.path} [${r.scheme}/${r.size}] ${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes[0]}`); }
console.log(`TOTAL violating nodes: ${total} across ${results.length} page-runs`);
