// FE-10 numbers for /viewer. Needs a running production build:
//   npm run build && npx next start -p 3199   then   node scripts/measure-viewer.mjs
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3199";

async function load(browser, path, { reducedMotion = false, start = false } = {}) {
  const ctx = await browser.newContext({
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
  });
  const page = await ctx.newPage();
  const files = [];
  page.on("requestfinished", async (req) => {
    const sizes = await req.sizes().catch(() => null);
    files.push({ url: req.url(), type: req.resourceType(), bytes: sizes?.responseBodySize ?? 0 });
  });
  const t0 = Date.now();
  await page.goto(BASE + path);
  if (path === "/viewer" && !reducedMotion) {
    await page.locator("canvas").waitFor();
    await page.getByLabel("Part").locator("option").nth(3).waitFor({ state: "attached" });
  }
  if (start) {
    await page.getByRole("button", { name: "Start the 3D scene" }).click();
    await page.locator("canvas").waitFor();
    await page.getByLabel("Part").locator("option").nth(3).waitFor({ state: "attached" });
  }
  await page.waitForLoadState("networkidle");
  const ready = Date.now() - t0;
  return { page, ctx, files, ready };
}

const kb = (n) => (n / 1024).toFixed(1) + " KB";
const sum = (files, f) => files.filter(f).reduce((a, x) => a + x.bytes, 0);

const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

const home = await load(browser, "/");
const poster = await load(browser, "/viewer", { reducedMotion: true });
const scene = await load(browser, "/viewer");

console.log("JS transferred (gzip, over the wire):");
console.log("  /               ", kb(sum(home.files, (f) => f.type === "script")));
console.log("  /viewer, poster ", kb(sum(poster.files, (f) => f.type === "script")), "(reduced motion: no three.js)");
console.log("  /viewer, 3D     ", kb(sum(scene.files, (f) => f.type === "script")));
const glb = scene.files.find((f) => f.url.endsWith(".glb"));
console.log("  model reed-vase.glb", kb(glb?.bytes ?? 0));
console.log("  other requests to third parties:", scene.files.filter((f) => !f.url.startsWith(BASE)).length);
console.log("Time to scene ready (software GL):", scene.ready, "ms");

// Frame rate while auto-rotating, then while idle (demand rendering).
const fps = (page, ms) =>
  page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        const canvas = document.querySelector("canvas");
        const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
        let frames = 0;
        const orig = gl.drawElements.bind(gl);
        gl.drawElements = (...a) => { frames++; return orig(...a); };
        setTimeout(() => { gl.drawElements = orig; resolve(frames); }, ms);
      }),
    ms,
  );
const rotating = await fps(scene.page, 3000);
await scene.page.getByLabel(/Auto-rotate speed/).fill("0");
await scene.page.waitForTimeout(2000); // let damping settle
const idle = await fps(scene.page, 3000);
console.log("Draw calls in 3 s, auto-rotating:", rotating, "(", (rotating / 3).toFixed(0), "/s incl. several per frame )");
console.log("Draw calls in 3 s, idle:", idle);
const frames = await scene.page.evaluate(
  () =>
    new Promise((resolve) => {
      let n = 0;
      const start = performance.now();
      const tick = () => { n++; if (performance.now() - start < 3000) requestAnimationFrame(tick); else resolve(n / 3); };
      requestAnimationFrame(tick);
    }),
);
console.log("Page rAF rate while idle:", frames.toFixed(0), "fps (page itself is not blocked)");

await browser.close();
