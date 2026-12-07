// Usage: node scripts/audit/summarize.mjs <dir> [--details]
import { readdirSync, readFileSync } from "node:fs";
const dir = process.argv[2];
const details = process.argv.includes("--details");
const pages = readdirSync(dir).filter((f) => f.endsWith(".report.json")).sort();
console.log("page | perf | a11y | bp | seo | FCP | LCP | TBT | CLS | SI");
for (const f of pages) {
  const r = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
  const s = (k) => Math.round(r.categories[k].score * 100);
  const a = (id) => r.audits[id].displayValue ?? "";
  console.log([f.replace(".report.json", ""), s("performance"), s("accessibility"), s("best-practices"), s("seo"),
    a("first-contentful-paint"), a("largest-contentful-paint"), a("total-blocking-time"), a("cumulative-layout-shift"), a("speed-index")].join(" | "));
  if (details) {
    for (const cat of Object.values(r.categories)) {
      for (const ref of cat.auditRefs) {
        const au = r.audits[ref.id];
        if (au.score !== null && au.score < 0.9 && au.scoreDisplayMode !== "informative" && au.scoreDisplayMode !== "notApplicable") {
          const items = (au.details?.items ?? []).slice(0, 4).map((i) => i.node?.snippet ?? i.url ?? i.label ?? "").filter(Boolean);
          console.log(`   [${cat.id}] ${ref.id} (${au.score}) ${au.displayValue ?? ""} ${items.join(" || ").slice(0, 300)}`);
        }
      }
    }
  }
}
