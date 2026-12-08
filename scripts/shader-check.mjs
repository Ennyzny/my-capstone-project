// Evidence for the shader hero. Run against a production server:
//   npm run build && npx next start -p 3199   (other terminal)
//   node scripts/shader-check.mjs [baseURL]
// Writes screenshots + evidence/shader/results.json.
import { chromium, webkit, devices } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3199";
const out = process.env.OUT ?? "evidence/shader";
mkdirSync(out, { recursive: true });
const results = {};
const swiftshader = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];

const countRaf = `(() => { window.__raf = 0; const o = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => o((t) => { window.__raf++; cb(t); }); })();`;

// Max / mean relative luminance (WCAG) of a PNG, measured in the page.
async function luminance(page, png) {
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const x = c.getContext("2d"); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    let max = 0, sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const L = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      if (L > max) max = L; sum += L; n++;
    }
    return { max, mean: sum / n };
  }, png.toString("base64"));
}
const contrastWhite = (L) => 1.05 / (L + 0.05);
const diffMean = (page, a, b) => page.evaluate(async ([x, y]) => {
  const load = async (s) => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode();
    const c = document.createElement("canvas"); c.width = i.width; c.height = i.height;
    const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
  const A = await load(x), B = await load(y); let s = 0;
  for (let i = 0; i < A.length; i += 4) s += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
  return s / (A.length / 4) / 3;
}, [a.toString("base64"), b.toString("base64")]);

async function run(name, browserType, contextOptions, launch = {}) {
  const browser = await browserType.launch(launch);
  const r = (results[name] = {});
  try {
    // 1. Normal motion: renders, animates, DPR capped.
    const ctx = await browser.newContext(contextOptions);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.addInitScript(countRaf);
    await page.goto(base, { waitUntil: "networkidle" });
    const hero = page.getByTestId("shader-hero");
    await page.waitForFunction(() => document.querySelector("[data-testid=shader-hero]")?.dataset.state === "running", null, { timeout: 15000 }).catch(() => {});
    r.state = await hero.getAttribute("data-state");
    const dims = await page.getByTestId("shader-canvas").evaluate((c) => ({
      cssW: c.getBoundingClientRect().width, bufW: c.width, bufH: c.height, dpr: window.devicePixelRatio }));
    r.dpr = { devicePixelRatio: dims.dpr, bufferToCssRatio: +(dims.bufW / dims.cssW).toFixed(3), capOk: dims.bufW / dims.cssW <= 1.5 + 0.01 };
    await page.screenshot({ path: `${out}/${name}-01-hero.png` });

    // Contrast: hide the text, shoot the shader alone, measure the brightest pixel.
    const copy = page.locator("[data-testid=shader-hero] > div");
    await copy.evaluate((e) => (e.style.visibility = "hidden"));
    await page.mouse.move(100, 100);
    await page.waitForTimeout(1200);
    // Left 70% only: the copy lives there, and it keeps host overlays (e.g. the Vercel preview toolbar on the right edge) out of the measurement.
    const box = await hero.boundingBox();
    const clip = { x: box.x, y: box.y, width: box.width * 0.7, height: box.height };
    const bgA = await page.screenshot({ clip });
    r.contrast = await luminance(page, bgA);
    r.contrast.whiteTextRatioAtBrightestPixel = +contrastWhite(r.contrast.max).toFixed(2);
    r.contrast.passesAA = r.contrast.whiteTextRatioAtBrightestPixel >= 4.5;

    // Mouse lean: moving the cursor to the other side changes the picture.
    await page.mouse.move(900, 500);
    await page.waitForTimeout(1500);
    const bgB = await page.screenshot({ clip });
    r.mouseLean = { meanChannelDiff: +(await diffMean(page, bgA, bgB)).toFixed(3) };
    await copy.evaluate((e) => (e.style.visibility = ""));

    // Animation runs: rAF callbacks over 1 s.
    const f0 = await page.evaluate(() => window.__raf);
    await page.waitForTimeout(1000);
    r.fpsWhileVisible = (await page.evaluate(() => window.__raf)) - f0;

    // 2. Hidden tab: loop stops.
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForTimeout(300);
    const h0 = await page.evaluate(() => window.__raf);
    await page.waitForTimeout(1000);
    r.hiddenTab = { state: await hero.getAttribute("data-state"), framesIn1s: (await page.evaluate(() => window.__raf)) - h0 };
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForTimeout(500);
    r.resumed = await hero.getAttribute("data-state");
    r.consoleErrors = errors;
    await ctx.close();

    // 3. Reduced motion: one still frame, no loop.
    const rctx = await browser.newContext({ ...contextOptions, reducedMotion: "reduce" });
    const rp = await rctx.newPage();
    await rp.addInitScript(countRaf);
    await rp.goto(base, { waitUntil: "networkidle" });
    await rp.waitForTimeout(800);
    const s0 = await rp.evaluate(() => window.__raf);
    await rp.waitForTimeout(1500);
    r.reducedMotion = {
      state: await rp.getByTestId("shader-hero").getAttribute("data-state"),
      framesIn1_5s: (await rp.evaluate(() => window.__raf)) - s0,
    };
    await rp.screenshot({ path: `${out}/${name}-02-reduced-motion.png` });
    await rctx.close();

    // 4. No WebGL: CSS gradient fallback, text still there.
    const nctx = await browser.newContext(contextOptions);
    await nctx.addInitScript(() => {
      const g = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === "webgl" ? null : g.call(this, t, ...a); };
    });
    const np = await nctx.newPage();
    await np.goto(base, { waitUntil: "networkidle" });
    await np.waitForTimeout(500);
    r.noWebGL = {
      state: await np.getByTestId("shader-hero").getAttribute("data-state"),
      headlineVisible: await np.getByRole("heading", { level: 1, name: "EkoTrstika" }).isVisible(),
    };
    await np.screenshot({ path: `${out}/${name}-03-no-webgl-gradient.png` });
    await nctx.close();
  } catch (e) { r.error = String(e); }
  await browser.close();
}

await run("chromium-desktop", chromium, { viewport: { width: 1280, height: 720 } }, { args: swiftshader });
await run("chromium-iphone", chromium, { ...devices["iPhone 14"] }, { args: swiftshader });
await run("webkit-desktop-safari", webkit, { viewport: { width: 1280, height: 720 } });
await run("webkit-iphone-mobile-safari", webkit, { ...devices["iPhone 14"] });
writeFileSync(`${out}/results.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
