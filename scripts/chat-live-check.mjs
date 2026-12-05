// Live check of the DEPLOYED chat with the REAL model, in a real Chrome.
// No mocks: browser -> Vercel preview -> /api/chat -> Groq.
//
// It sends about 6 chat requests (the app allows 10 per minute per IP and the
// free Groq tier has a daily cap), so do not run it in a loop.
//
//   npm i --no-save playwright
//   node scripts/chat-live-check.mjs
//
// Env: BASE_URL (default: the feat/streaming-chat preview), CHROME_PATH.
// Output: evidence/chat-live/REPORT.md + screenshots.
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const BASE_URL =
  process.env.BASE_URL ??
  "https://my-capstone-project-git-feat-streaming-chat-ennyznys-projects.vercel.app";
const OUT = "evidence/chat-live";
mkdirSync(OUT, { recursive: true });

const lines = [];
const rows = [];
const log = (s = "") => {
  console.log(s);
  lines.push(s);
};
function check(criterion, name, ok, detail = "") {
  rows.push({ criterion, name, ok, detail });
  log(`${ok ? "PASS" : "FAIL"}  [${criterion}] ${name}${detail ? `  -> ${detail}` : ""}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const state = (page) =>
  page.evaluate(() => {
    const tags = [...document.querySelectorAll("span.sr-only")].filter(
      (s) => s.textContent === "Assistant: ",
    );
    const last = tags.length ? tags[tags.length - 1].parentElement : null;
    const log = document.querySelector('[role="log"]');
    return {
      count: tags.length,
      text: last ? last.textContent.slice("Assistant: ".length) : "",
      dots: Boolean(last?.querySelector('[aria-hidden="true"]')),
      stopVisible: [...document.querySelectorAll("button")].some((b) => /stop/i.test(b.textContent)),
      stopped: [...document.querySelectorAll("p")].some((p) => p.textContent === "Stopped"),
      alert: document.querySelector("main [role='alert']")?.textContent ?? "",
      scrollTop: log.scrollTop,
      scrollHeight: log.scrollHeight,
      clientHeight: log.clientHeight,
    };
  });

async function send(page, text) {
  await page.getByLabel("Your message").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
}
async function until(page, pred, timeout, label) {
  const t0 = Date.now();
  for (;;) {
    const s = await state(page);
    if (pred(s)) return { s, ms: Date.now() - t0 };
    if (s.alert) throw new Error(`app showed an error while waiting for ${label}: ${s.alert}`);
    if (Date.now() - t0 > timeout) throw new Error(`timeout waiting for ${label}`);
    await sleep(20);
  }
}

let browser;
try {
  log(`# Live check  (${new Date().toISOString()})`);
  log(`Target: ${BASE_URL}`);
  log("Real model through the real deployment. Nothing is mocked.");
  log();

  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 800 } });
  const page = await ctx.newPage();

  // Everything the browser receives, to prove no key reaches it.
  const bodies = [];
  const requestInfo = [];
  page.on("request", (r) => requestInfo.push(`${r.url()} ${JSON.stringify(r.headers())} ${r.postData() ?? ""}`));
  page.on("response", async (r) => {
    const type = r.headers()["content-type"] ?? "";
    if (r.url().startsWith(BASE_URL) && /json|javascript|html|text\/plain/.test(type)) {
      try { bodies.push(await r.text()); } catch { /* streaming body */ }
    }
  });

  await page.goto(`${BASE_URL}/chat`);
  await page.getByLabel("Your message").waitFor();

  // ---------------------------------------------------------------- 1. streaming
  log("## 1. Responses visibly stream token by token (real model)");
  const t0 = Date.now();
  await send(page, "In two short sentences: what can a reed basket be used for?");
  const thinking = await until(page, (s) => s.dots && s.stopVisible, 8000, "thinking indicator");
  await page.screenshot({ path: `${OUT}/01-thinking.png` });
  const samples = [];
  let firstText = null;
  for (;;) {
    const s = await state(page);
    const t = Date.now() - t0;
    if (s.text.length > 0 && firstText === null) firstText = t;
    if (s.count >= 2) samples.push({ t, len: s.text.length });
    if (s.count >= 2 && !s.stopVisible && s.text.length > 10) break;
    if (s.alert) throw new Error(`error shown: ${s.alert}`);
    if (t > 45000) throw new Error("reply did not finish in 45 s");
    await sleep(25);
  }
  const doneAt = Date.now() - t0;
  const lens = samples.map((x) => x.len);
  const distinct = new Set(lens).size;
  const monotonic = lens.every((l, i) => i === 0 || l >= lens[i - 1]);
  const midpoint = samples.find((x) => x.len > 0 && x.len < Math.max(...lens) * 0.6);
  log(`  indicator after ${thinking.ms} ms; first text ${firstText} ms; finished ${doneAt} ms (after click)`);
  log(`  text length over time (ms:chars): ${samples.filter((_, i) => i % 8 === 0).map((x) => `${x.t}:${x.len}`).join("  ")}`);
  log(`  final reply: "${(await state(page)).text}"`);
  check("stream", "thinking indicator shown before the first token", thinking.s.text === "", `${thinking.ms} ms after click`);
  check("stream", "text grows in many small steps", distinct >= 6, `${distinct} distinct lengths`);
  check("stream", "text only grows", monotonic);
  check("stream", "partial reply visible while Stop is still shown", Boolean(midpoint), midpoint ? `${midpoint.len} chars at ${midpoint.t} ms` : "none");
  await page.screenshot({ path: `${OUT}/02-streamed-reply.png` });

  // ---------------------------------------------------------------- 2. stop
  log();
  log("## 2. Generation can be stopped mid-stream without breaking state");
  let stopOk = false;
  for (let attempt = 1; attempt <= 2 && !stopOk; attempt++) {
    await send(page, attempt === 1
      ? "List 12 different products that could be made from reed, one per line, each with a one-sentence description."
      : "Describe in detail, in at least eight sentences, how reed products are made.");
    let reached = false;
    for (;;) {
      const s = await state(page);
      if (s.stopVisible && s.text.length > 30) { reached = true; break; }
      if (!s.stopVisible && s.text.length > 0) break; // finished before we could stop it
      if (s.alert) throw new Error(`error shown: ${s.alert}`);
      await sleep(20);
    }
    if (reached) {
      await page.getByRole("button", { name: /stop/i }).click();
      stopOk = true;
      await page.screenshot({ path: `${OUT}/03-after-stop.png` });
    } else {
      log(`  attempt ${attempt}: the reply finished before it could be stopped, retrying`);
      await sleep(1500);
    }
  }
  check("stop", "caught a reply mid-stream and clicked Stop", stopOk);
  if (stopOk) {
    await sleep(600);
    const after = await state(page);
    await sleep(800);
    const later = await state(page);
    check("stop", "partial reply stays on screen", after.text.length > 0, `${after.text.length} chars kept`);
    check("stop", "no more text arrives after Stop", later.text === after.text, `still ${later.text.length} chars 800 ms later`);
    check("stop", "reply is marked 'Stopped'", later.stopped);
    check("stop", "input enabled and Send button back", (await page.getByLabel("Your message").isEnabled()) && (await page.getByRole("button", { name: "Send" }).isVisible()));
    await sleep(3000); // stay well inside the per-minute limit
    await send(page, "Thanks. Now just say OK.");
    const next = await until(page, (s) => s.count >= 4 && !s.stopVisible && s.text.length > 0, 45000, "reply after stop");
    check("stop", "after Stop, the next send works and completes", next.s.text.length > 0 && !next.s.alert, `reply: "${next.s.text.slice(0, 60)}"`);
    await page.screenshot({ path: `${OUT}/04-send-after-stop.png` });
  }

  // ---------------------------------------------------------------- 3. state
  log();
  log("## 3. Conversation state survives multiple turns (and a refresh)");
  await page.getByRole("button", { name: "New chat" }).click();
  await sleep(6000); // keep under 10 requests per minute
  await send(page, "My name is Mira and I want a basket for bread. Please remember my name.");
  await until(page, (s) => s.count >= 2 && !s.stopVisible && s.text.length > 0, 45000, "turn 1");
  await sleep(2000);
  await send(page, "What is my name?");
  const t2 = await until(page, (s) => s.count >= 3 && !s.stopVisible && s.text.length > 0, 45000, "turn 2");
  log(`  turn 2 reply: "${t2.s.text}"`);
  check("state", "the model uses what the first turn said", /Mira/i.test(t2.s.text), `"${t2.s.text.slice(0, 80)}"`);
  await page.screenshot({ path: `${OUT}/05-multi-turn.png` });
  await page.reload();
  await page.getByLabel("Your message").waitFor();
  const restored = await page.evaluate(() => document.querySelector('[role="log"]').textContent);
  check("state", "refresh restores the conversation", restored.includes("My name is Mira") && /Mira/.test(restored.split("What is my name?")[1] ?? ""));
  await page.screenshot({ path: `${OUT}/06-after-refresh.png` });

  // ---------------------------------------------------------------- 4. key
  log();
  log("## 4. API key lives server-side only");
  const keyPattern = /gsk_[A-Za-z0-9]{10,}/;
  const leakedBody = bodies.filter((b) => keyPattern.test(b)).length;
  const leakedReq = requestInfo.filter((r) => keyPattern.test(r)).length;
  check("key", "no Groq key pattern in anything the browser sent or received", leakedBody + leakedReq === 0, `${requestInfo.length} requests and ${bodies.length} responses inspected for gsk_...`);
  check("key", "browser only talked to the app, never to the model API", requestInfo.every((r) => !r.includes("groq.com")), "no request to groq.com");
  const noKey = await page.evaluate(async () => {
    const r = await fetch("/api/chat", { method: "POST", body: JSON.stringify({ messages: [] }) });
    return { status: r.status, text: await r.text() };
  });
  check("key", "invalid request is rejected before the model", noKey.status === 400, `HTTP ${noKey.status} ${noKey.text}`);
  await ctx.close();

  // ---------------------------------------------------------------- 5. phone
  log();
  log("## 5. Usable at phone width (375 x 667, touch)");
  await sleep(8000);
  const phone = await browser.newContext({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  });
  const m = await phone.newPage();
  await m.goto(`${BASE_URL}/chat`);
  await m.getByLabel("Your message").waitFor();
  const layout = await m.evaluate(() => {
    const ta = document.getElementById("chat-input");
    const b = ta.getBoundingClientRect();
    return { docW: document.documentElement.scrollWidth, winW: innerWidth, winH: innerHeight, font: parseFloat(getComputedStyle(ta).fontSize), bottom: b.bottom };
  });
  check("phone", "no horizontal scroll", layout.docW <= layout.winW, `${layout.docW} <= ${layout.winW}`);
  check("phone", "input font >= 16px", layout.font >= 16, `${layout.font}px`);
  check("phone", "input visible without scrolling the page", layout.bottom <= layout.winH, `bottom ${Math.round(layout.bottom)} <= ${layout.winH}`);
  await m.screenshot({ path: `${OUT}/07-phone-empty.png` });
  const ta = m.getByLabel("Your message");
  await ta.tap();
  await ta.fill("Give me a numbered list of 8 reed products with one sentence each.");
  await m.getByRole("button", { name: "Send" }).tap();
  await until(m, (s) => s.text.length > 20, 30000, "phone text");
  await m.screenshot({ path: `${OUT}/08-phone-streaming.png` });
  const phoneDone = await until(m, (s) => !s.stopVisible && s.text.length > 40, 45000, "phone reply done");
  const g = phoneDone.s.scrollHeight - phoneDone.s.scrollTop - phoneDone.s.clientHeight;
  check("phone", "a streamed reply ends at the bottom of the view", g <= 48, `gap to bottom ${Math.round(g)}px`);
  await m.screenshot({ path: `${OUT}/09-phone-reply.png` });
  await phone.close();

  const pass = rows.filter((r) => r.ok).length;
  log();
  log(`## Summary: ${pass}/${rows.length} checks passed`);
  const crit = { stream: "Responses visibly stream token by token", stop: "Generation can be stopped mid-stream without breaking state", state: "Conversation state survives multiple turns", key: "API key lives server-side only", phone: "Usable at phone width" };
  for (const [k, title] of Object.entries(crit)) {
    const r = rows.filter((x) => x.criterion === k);
    log(`  ${r.length && r.every((x) => x.ok) ? "PASS" : "FAIL"}  ${title}  (${r.filter((x) => x.ok).length}/${r.length})`);
  }
  writeFileSync(`${OUT}/REPORT.md`, "```\n" + lines.join("\n") + "\n```\n");
  process.exitCode = rows.every((r) => r.ok) ? 0 : 1;
} catch (e) {
  log(`ERROR: ${e.stack ?? e}`);
  writeFileSync(`${OUT}/REPORT.md`, "```\n" + lines.join("\n") + "\n```\n");
  process.exitCode = 2;
} finally {
  await browser?.close();
}
