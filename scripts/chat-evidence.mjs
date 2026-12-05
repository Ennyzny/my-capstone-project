// Real-browser evidence for the /chat evaluation criteria.
//
// What is REAL: the production build (`next start`), real HTTP + SSE between
// browser -> /api/chat -> upstream, real Chrome, real clicks/wheel scrolling.
// What is FAKE: the upstream model. A local server speaks Groq's (OpenAI-
// compatible) streaming protocol, so the app's streaming/stop/state code is
// exercised end to end without using any quota. It proves the app plumbing,
// not the language model's text.
//
// Run:
//   npm run build
//   npm i --no-save playwright
//   node scripts/chat-evidence.mjs
// Output: evidence/chat/REPORT.md + screenshots.
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const APP_PORT = 3199;
const MOCK_PORT = 4010;
const APP = `http://localhost:${APP_PORT}`;
const SECRET = "gsk_EVIDENCE-SECRET-9f3a7c1d";
const OUT = "evidence/chat";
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

// ---------------------------------------------------------------- fake upstream
const upstream = []; // one entry per request the app made to the "model API"

function replyFor(messages) {
  const users = messages.filter((m) => m.role === "user");
  const text = (m) =>
    typeof m.content === "string"
      ? m.content
      : m.content.map((b) => b.text ?? "").join("");
  const last = text(users[users.length - 1]);
  if (/long/i.test(last)) {
    return Array.from({ length: 160 }, (_, i) => `word${i + 1}${i % 12 === 11 ? "\n\n" : " "}`);
  }
  if (/what.*my name/i.test(last)) {
    const first = users.map(text).join(" ");
    const name = /name is (\w+)/i.exec(first)?.[1];
    return `Your name is ${name ?? "unknown"}, as you told me earlier. I can see ${messages.length} messages of history.`
      .split(/(?<= )/);
  }
  return `Reed is a fast growing wetland plant. I received ${messages.length} message${messages.length > 1 ? "s" : ""} in this request.`
    .split(/(?<= )/);
}

const mock = createServer((req, res) => {
  // Groq's API is OpenAI-compatible: POST <base>/chat/completions, SSE chunks.
  if (req.method !== "POST" || !req.url.endsWith("/chat/completions")) {
    res.writeHead(404).end();
    return;
  }
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const body = JSON.parse(raw);
    const convo = body.messages.filter((m) => m.role !== "system");
    const tokens = replyFor(convo);
    const delay = /long/i.test(JSON.stringify(convo.at(-1))) ? 40 : 90;
    const entry = {
      startedAt: Date.now(),
      authorization: req.headers["authorization"],
      model: body.model,
      roles: convo.map((m) => m.role), // system prompt excluded; reported separately
      hasSystemPrompt: body.messages[0]?.role === "system",
      maxTokens: body.max_tokens,
      sent: 0,
      total: tokens.length,
      closedEarly: false,
      closedAt: null,
      completed: false,
    };
    upstream.push(entry);

    const chunk = (delta, finish = null, extra = {}) =>
      "data: " +
      JSON.stringify({
        id: "chatcmpl-evidence",
        object: "chat.completion.chunk",
        created: Math.floor(Date.now() / 1000),
        model: body.model,
        choices: [{ index: 0, delta, finish_reason: finish }],
        ...extra,
      }) +
      "\n\n";

    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    res.write(chunk({ role: "assistant", content: "" }));
    // "Thinking" pause BEFORE the first token so the indicator is observable.
    const timers = [];
    res.on("close", () => {
      entry.closedAt = Date.now();
      if (!entry.completed) entry.closedEarly = true;
      timers.forEach(clearTimeout);
    });
    timers.push(
      setTimeout(() => {
        tokens.forEach((t, i) => {
          timers.push(
            setTimeout(() => {
              entry.sent++;
              res.write(chunk({ content: t }));
              if (i === tokens.length - 1) {
                res.write(
                  chunk({}, "stop", {
                    usage: {
                      prompt_tokens: 10,
                      completion_tokens: tokens.length,
                      total_tokens: 10 + tokens.length,
                    },
                  }),
                );
                res.write("data: [DONE]\n\n");
                entry.completed = true;
                res.end();
              }
            }, i * delay),
          );
        });
      }, 1200),
    );
  });
});
await new Promise((r) => mock.listen(MOCK_PORT, r));

// ---------------------------------------------------------------- start the app
const app = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(APP_PORT)],
  {
    env: {
      ...process.env,
      GROQ_API_KEY: SECRET,
      GROQ_BASE_URL: `http://localhost:${MOCK_PORT}/openai/v1`,
    },
    stdio: "ignore",
  },
);
async function waitForApp() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${APP}/chat`);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("app did not start");
}

function cleanup() {
  try {
    // Only the process this script started, plus its children.
    execSync(`taskkill /PID ${app.pid} /T /F`, { stdio: "ignore" });
  } catch {
    /* already gone */
  }
  mock.close();
}

// ---------------------------------------------------------------- helpers
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = (page) =>
  page.evaluate(() => {
    const tag = [...document.querySelectorAll("span.sr-only")].filter(
      (s) => s.textContent === "Assistant: ",
    );
    const bubbles = tag.map((s) => s.parentElement);
    const last = bubbles[bubbles.length - 1];
    const text = last ? last.textContent.slice("Assistant: ".length) : "";
    const log = document.querySelector('[role="log"]');
    const stop = [...document.querySelectorAll("button")].some((b) => /stop/i.test(b.textContent));
    return {
      count: bubbles.length,
      text,
      dots: Boolean(last?.querySelector('[aria-hidden="true"]')),
      stopVisible: stop,
      scrollTop: log.scrollTop,
      scrollHeight: log.scrollHeight,
      clientHeight: log.clientHeight,
    };
  });

async function send(page, text) {
  await page.getByLabel("Your message").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
}

async function waitFor(page, pred, timeout = 15000, label = "condition") {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await state(page);
    if (pred(s)) return { s, ms: Date.now() - t0 };
    await sleep(20);
  }
  throw new Error(`timeout waiting for ${label}`);
}

async function installObserver(page) {
  // Records, on every DOM change, whether the newest reply bubble shows
  // dots / text. A frame with neither would be the "flicker" the brief warns about.
  await page.evaluate(() => {
    window.__frames = [];
    const root = document.querySelector('[role="log"]');
    const snap = () => {
      const tag = [...document.querySelectorAll("span.sr-only")].filter(
        (s) => s.textContent === "Assistant: ",
      );
      const last = tag.length ? tag[tag.length - 1].parentElement : null;
      if (!last) return;
      window.__frames.push({
        t: performance.now(),
        n: tag.length,
        dots: Boolean(last.querySelector('[aria-hidden="true"]')),
        text: last.textContent.slice("Assistant: ".length).length,
      });
    };
    new MutationObserver(snap).observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
}

// ---------------------------------------------------------------- run
let browser;
try {
  await waitForApp();
  log(`# /chat evidence run  (${new Date().toISOString()})`);
  log(`App: next start :${APP_PORT} (production build). Upstream: local fake Groq-compatible server :${MOCK_PORT}.`);
  log(`The fake upstream sends 1.2 s of "thinking" silence, then one token every 90 ms.`);
  log();

  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });

  // ============================ desktop context ============================
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 800 }, extraHTTPHeaders: { "x-forwarded-for": "198.51.100.1" } });
  const page = await ctx.newPage();

  // Network capture for the API-key criterion.
  const seen = [];
  page.on("request", (r) => seen.push({ kind: "request", url: r.url(), headers: r.headers(), body: r.postData() ?? "" }));
  const responseBodies = [];
  page.on("response", async (r) => {
    const type = r.headers()["content-type"] ?? "";
    if (/json|javascript|html|text/.test(type) && r.url().startsWith(APP) && !type.includes("event-stream")) {
      try {
        responseBodies.push({ url: r.url(), body: await r.text() });
      } catch {
        /* body unavailable */
      }
    }
  });

  await page.goto(`${APP}/chat`);
  await page.getByLabel("Your message").waitFor();
  await installObserver(page);

  // ---------- 1. token-by-token streaming ----------
  log("## 1. Responses visibly stream token by token");
  const t0 = Date.now();
  await send(page, "Tell me about reed");
  const thinking = await waitFor(page, (s) => s.dots && s.stopVisible, 5000, "thinking indicator");
  await page.screenshot({ path: `${OUT}/01-thinking-desktop.png` });
  const samples = [];
  let firstTextAt = null;
  for (;;) {
    const s = await state(page);
    const t = Date.now() - t0;
    if (s.text.length > 0 && firstTextAt === null) firstTextAt = t;
    if (s.count >= 2) samples.push({ t, len: s.text.length, dots: s.dots });
    if (s.count >= 2 && !s.stopVisible && s.text.length > 20) break;
    if (t > 20000) break;
    await sleep(25);
  }
  const lens = samples.map((s) => s.len);
  const distinct = [...new Set(lens)];
  const monotonic = lens.every((l, i) => i === 0 || l >= lens[i - 1]);
  const mid = samples.find((s) => s.len > 0 && s.len < Math.max(...lens) * 0.6);
  log(`  thinking indicator seen after ${thinking.ms} ms; first text at ${firstTextAt} ms after click`);
  log(`  text length over time (ms:chars): ${samples.filter((_, i) => i % 6 === 0).map((s) => `${s.t}:${s.len}`).join("  ")}`);
  check("stream", "thinking indicator shown before first token", thinking.s.dots && thinking.s.text === "", `${thinking.ms} ms after click, no text yet`);
  check("stream", "text arrives in many small steps, not one block", distinct.length >= 8, `${distinct.length} distinct lengths observed`);
  check("stream", "text only grows (never flickers back)", monotonic);
  check("stream", "partial reply visible while still generating", Boolean(mid), mid ? `${mid.len} chars at ${mid.t} ms, Stop still shown` : "none");
  // handoff: after the reply bubble first exists, no frame may have neither dots nor text.
  const frames = await page.evaluate(() => window.__frames);
  const replyFrames = frames.filter((f) => f.n >= 2);
  const empty = replyFrames.filter((f) => !f.dots && f.text === 0);
  const firstTextFrame = replyFrames.findIndex((f) => f.text > 0);
  const dotsAtHandoff = replyFrames[firstTextFrame]?.dots;
  check("stream", "indicator -> first token handoff has no empty frame", empty.length === 0 && replyFrames.length > 0, `${replyFrames.length} DOM states recorded, ${empty.length} with neither dots nor text; dots gone in same commit as first text: ${dotsAtHandoff === false}`);
  await waitFor(page, (s) => !s.stopVisible, 10000, "reply finished");
  await page.screenshot({ path: `${OUT}/02-streamed-reply-desktop.png` });

  // ---------- 2. stop mid-stream ----------
  log();
  log("## 2. Generation can be stopped mid-stream without breaking state");
  const before = upstream.length;
  await send(page, "Tell me more");
  await waitFor(page, (s) => s.count >= 3 && s.text.length > 25, 15000, "partial text");
  const atStop = await state(page);
  await page.getByRole("button", { name: /stop/i }).click();
  const stopClickAt = Date.now();
  await page.screenshot({ path: `${OUT}/03-after-stop-desktop.png` });
  await sleep(700);
  const afterStop = await state(page);
  const entry = upstream[before];
  const inputEnabled = await page.getByLabel("Your message").isEnabled();
  const stoppedLabel = await page.getByText("Stopped", { exact: true }).isVisible();
  const sendBack = await page.getByRole("button", { name: "Send" }).isVisible();
  check("stop", "partial reply stays on screen after Stop", afterStop.text.length > 0 && afterStop.text.length >= atStop.text.length - 1, `"${afterStop.text.slice(0, 40)}..." (${afterStop.text.length} chars)`);
  check("stop", "no more text arrives after Stop", afterStop.text === (await (async () => { await sleep(500); return (await state(page)).text; })()), `length stayed ${afterStop.text.length} for 500 ms more`);
  check("stop", "reply is marked 'Stopped'", stoppedLabel);
  check("stop", "input enabled and Send button back", inputEnabled && sendBack);
  check("stop", "upstream request was cancelled (not left running)", entry.closedEarly && entry.closedAt - stopClickAt < 1500, `upstream connection closed ${entry.closedAt - stopClickAt} ms after click; it had sent ${entry.sent}/${entry.total} tokens`);
  // Stop, then send again (the reviewer's first test)
  await send(page, "Ok, one more question");
  await waitFor(page, (s) => s.count >= 4 && !s.stopVisible && s.text.includes("received"), 15000, "second reply after stop");
  const resent = upstream[before + 1];
  check("stop", "after Stop, the next send works and completes", resent.completed, `reply: "${(await state(page)).text.slice(0, 60)}..."`);
  check("stop", "next request carries the partial reply as history", JSON.stringify(resent.roles) === JSON.stringify(["user", "assistant", "user", "assistant", "user"]), `roles sent upstream: ${resent.roles.join(",")}`);
  await page.screenshot({ path: `${OUT}/04-send-after-stop-desktop.png` });

  // ---------- 3. multiple turns + refresh ----------
  log();
  log("## 3. Conversation state survives multiple turns (and a refresh)");
  await page.getByRole("button", { name: "New chat" }).click();
  const mark = upstream.length;
  await send(page, "My name is Mira and I like baskets.");
  await waitFor(page, (s) => s.count >= 2 && !s.stopVisible && s.text.includes("received"), 15000, "turn 1");
  await send(page, "What is reed?");
  await waitFor(page, (s) => s.count >= 3 && !s.stopVisible && s.text.includes("received"), 15000, "turn 2");
  await send(page, "What is my name?");
  await waitFor(page, (s) => s.count >= 4 && !s.stopVisible && s.text.includes("Your name"), 15000, "turn 3");
  const t3 = await state(page);
  log(`  turn 3 reply: "${t3.text}"`);
  check("state", "each turn sends the whole history (1, 3, 5 messages)", [1, 2, 3].every((n, i) => upstream[mark + i].roles.length === 2 * n - 1), `messages per request: ${[0, 1, 2].map((i) => upstream[mark + i].roles.length).join(", ")}`);
  check("state", "turn 3 can use what turn 1 said", /Mira/.test(t3.text), "fake model reads the name from the history the app sent");
  await page.screenshot({ path: `${OUT}/05-three-turns-desktop.png` });
  await page.reload();
  await page.getByLabel("Your message").waitFor();
  const restored = await page.evaluate(() => document.querySelector('[role="log"]').textContent);
  check("state", "refresh restores the conversation", restored.includes("My name is Mira") && restored.includes("Your name is Mira"));
  await page.screenshot({ path: `${OUT}/06-after-refresh-desktop.png` });

  // ---------- 4. API key ----------
  log();
  log("## 4. API key lives server-side only");
  const secretIn = (s) => s.includes(SECRET) || s.includes("EVIDENCE-SECRET");
  const leakedReq = seen.filter((r) => secretIn(r.url) || secretIn(JSON.stringify(r.headers)) || secretIn(r.body));
  check("key", "key is not in any request the browser made", leakedReq.length === 0, `${seen.length} browser requests inspected (urls, headers, bodies)`);
  const leakedRes = responseBodies.filter((r) => secretIn(r.body));
  check("key", "key is not in any HTML/JS/JSON the server sent", leakedRes.length === 0, `${responseBodies.length} responses inspected`);
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const staticFiles = walk(".next/static");
  const leakedFiles = staticFiles.filter((f) => secretIn(readFileSync(f, "latin1")));
  check("key", "key is not in the built client bundle", leakedFiles.length === 0, `${staticFiles.length} files in .next/static scanned`);
  check("key", "the server DID use the key upstream", upstream.every((u) => u.authorization === `Bearer ${SECRET}`), `all ${upstream.length} upstream calls carried the Authorization header (server-side)`);
  const apiCall = seen.find((r) => r.url.endsWith("/api/chat"));
  check("key", "browser talks only to /api/chat, never to the model API", seen.every((r) => !r.url.includes(`:${MOCK_PORT}`) && !r.url.includes("groq.com")), `browser POSTed to ${new URL(apiCall.url).pathname}`);
  // bad input never reaches the model
  const callsBefore = upstream.length;
  const bad = await page.evaluate(async () => {
    const r = await fetch("/api/chat", { method: "POST", body: JSON.stringify({ messages: [] }) });
    return { status: r.status, body: await r.text() };
  });
  check("key", "invalid request is rejected without calling the model", bad.status === 400 && upstream.length === callsBefore, `HTTP ${bad.status} ${bad.body}`);
  await ctx.close();

  // ============================ phone context ============================
  log();
  log("## 5. Usable at phone width (375 x 667, touch, mobile UA)");
  const phone = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": "198.51.100.2" },
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  });
  const m = await phone.newPage();
  await m.goto(`${APP}/chat`);
  await m.getByLabel("Your message").waitFor();
  await m.screenshot({ path: `${OUT}/07-empty-phone.png` });
  const layout = await m.evaluate(() => {
    const ta = document.getElementById("chat-input");
    const send = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Send");
    const box = (el) => el.getBoundingClientRect();
    return {
      docScrollW: document.documentElement.scrollWidth,
      winW: window.innerWidth,
      fontSize: parseFloat(getComputedStyle(ta).fontSize),
      taH: box(ta).height,
      sendH: box(send).height,
      sendW: box(send).width,
      inputBottom: box(ta).bottom,
      winH: window.innerHeight,
      chips: [...document.querySelectorAll("button")]
        .filter((b) => b.textContent.length > 20 && !/Jump/.test(b.textContent))
        .map((b) => box(b).height),
    };
  });
  check("phone", "no horizontal page scroll", layout.docScrollW <= layout.winW, `scrollWidth ${layout.docScrollW} <= ${layout.winW}`);
  check("phone", "input font >= 16px (iOS does not zoom on focus)", layout.fontSize >= 16, `${layout.fontSize}px`);
  check("phone", "Send and input are 44px+ tap targets", layout.sendH >= 44 && layout.taH >= 44 && layout.sendW >= 44, `Send ${layout.sendW}x${layout.sendH}, input height ${layout.taH}`);
  check("phone", "starter chips are 44px+ tap targets", layout.chips.length > 0 && layout.chips.every((h) => h >= 44), `heights: ${layout.chips.map((h) => Math.round(h)).join(", ")}`);
  check("phone", "input is inside the viewport (not hidden below the fold)", layout.inputBottom <= layout.winH, `input bottom ${Math.round(layout.inputBottom)} <= ${layout.winH}`);

  // Long streaming reply on the phone: follow-at-bottom, release on scroll-up, jump.
  const ta = m.getByLabel("Your message");
  await ta.tap();
  await ta.fill("Please write something long");
  await m.getByRole("button", { name: "Send" }).tap();
  await waitFor(m, (s) => s.text.length > 30, 15000, "phone text");
  await waitFor(m, (s) => s.scrollHeight > s.clientHeight + 150, 15000, "overflow");
  await sleep(300);
  const follow1 = await state(m);
  const gap1 = follow1.scrollHeight - follow1.scrollTop - follow1.clientHeight;
  await sleep(600);
  const follow2 = await state(m);
  const gap2 = follow2.scrollHeight - follow2.scrollTop - follow2.clientHeight;
  check("phone", "while streaming at the bottom, view follows new text", follow2.scrollTop > follow1.scrollTop && gap1 <= 48 && gap2 <= 48, `scrollTop ${Math.round(follow1.scrollTop)} -> ${Math.round(follow2.scrollTop)}, gap to bottom ${Math.round(gap1)}/${Math.round(gap2)}px`);
  await m.screenshot({ path: `${OUT}/08-streaming-pinned-phone.png` });

  // user scrolls up with a real wheel gesture over the conversation, MID-STREAM
  const box = await m.locator('[role="log"]').boundingBox();
  await m.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await m.mouse.wheel(0, -300);
  await sleep(150);
  const up1 = await state(m);
  await sleep(1200); // tokens keep arriving
  const up2 = await state(m);
  const stillStreaming = up2.stopVisible;
  const jumpVisible = await m.getByRole("button", { name: /jump to latest/i }).isVisible();
  check("phone", "scrolling up mid-stream releases the pin (no snap back)", stillStreaming && Math.abs(up2.scrollTop - up1.scrollTop) <= 2, `still streaming: ${stillStreaming}; scrollTop ${Math.round(up1.scrollTop)} -> ${Math.round(up2.scrollTop)} over 1.2 s while text grew ${up1.text.length} -> ${up2.text.length} chars`);
  check("phone", "'Jump to latest' button appears", jumpVisible);
  await m.screenshot({ path: `${OUT}/09-scrolled-up-jump-phone.png` });
  await m.getByRole("button", { name: /jump to latest/i }).tap();
  await sleep(300);
  const jumped = await state(m);
  const gapJ = jumped.scrollHeight - jumped.scrollTop - jumped.clientHeight;
  check("phone", "'Jump to latest' returns to the bottom and resumes following", gapJ <= 48, `gap to bottom ${Math.round(gapJ)}px`);
  const sawStop = await m.getByRole("button", { name: /stop/i }).isVisible();
  if (sawStop) {
    await m.getByRole("button", { name: /stop/i }).tap();
    await sleep(400);
    await m.screenshot({ path: `${OUT}/10-stopped-phone.png` });
    const sendOk = await m.getByRole("button", { name: "Send" }).isVisible();
    check("phone", "Stop works by touch and Send returns", sendOk);
  }
  await phone.close();

  // ============================ rate limit ============================
  log();
  log("## 6. Abuse limit: 10 requests per minute per client IP");
  const LIMIT_IP = "203.0.113.9";
  const validBody = JSON.stringify({ messages: [{ id: "u", role: "user", parts: [{ type: "text", text: "hi" }] }] });
  const callApi = async (ip) => {
    const ac = new AbortController();
    const r = await fetch(`${APP}/api/chat`, { method: "POST", headers: { "x-forwarded-for": ip }, body: validBody, signal: ac.signal });
    if (r.status === 200) {
      // Wait for real text, so the upstream call has certainly started and been logged.
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let seen = "";
      const deadline = Date.now() + 6000;
      while (!seen.includes("text-delta") && Date.now() < deadline) {
        const { done, value } = await reader.read();
        if (done) break;
        seen += decoder.decode(value, { stream: true });
      }
    }
    const info = { status: r.status, retryAfter: r.headers.get("retry-after"), body: r.status === 429 ? await r.text() : "" };
    ac.abort(); // we only need the status; closing also cancels the upstream call
    return info;
  };
  const upstreamBefore = upstream.length;
  const statuses = (await Promise.all(Array.from({ length: 10 }, () => callApi(LIMIT_IP)))).map((r) => r.status);
  const eleventh = await callApi(LIMIT_IP);
  await sleep(300);
  check("limit", "first 10 requests from one IP are accepted", statuses.every((s) => s === 200), `statuses: ${statuses.join(",")}`);
  check("limit", "11th request is answered 429 with Retry-After", eleventh.status === 429 && Number(eleventh.retryAfter) >= 1, `HTTP ${eleventh.status}, Retry-After ${eleventh.retryAfter}s, body ${eleventh.body}`);
  check("limit", "the blocked request never reached the model", upstream.length - upstreamBefore === 10, `${upstream.length - upstreamBefore} upstream calls for 11 requests`);
  const other = await callApi("203.0.113.10");
  check("limit", "a different IP is not affected", other.status === 200, `HTTP ${other.status}`);

  // what the visitor sees
  const limited = await browser.newContext({ viewport: { width: 1000, height: 800 }, extraHTTPHeaders: { "x-forwarded-for": LIMIT_IP } });
  const lp = await limited.newPage();
  await lp.goto(`${APP}/chat`);
  await send(lp, "Is anyone there?");
  const alert = lp.locator("main").getByRole("alert");
  await alert.waitFor({ timeout: 10000 });
  const alertText = await alert.innerText();
  await lp.screenshot({ path: `${OUT}/11-rate-limited-desktop.png` });
  const msgKept = (await lp.locator('[role="log"]').innerText()).includes("Is anyone there?");
  check("limit", "visitor sees a clear message, not a generic error", /too many requests/i.test(alertText), `"${alertText.replace(/\s+/g, " ").trim()}"`);
  check("limit", "their message stays and input remains usable", msgKept && (await lp.getByLabel("Your message").isEnabled()));
  await limited.close();

  // ---------------------------------------------------------------- summary
  const pass = rows.filter((r) => r.ok).length;
  log();
  log(`## Summary: ${pass}/${rows.length} checks passed`);
  const crit = { stream: "Responses visibly stream token by token", stop: "Generation can be stopped mid-stream without breaking state", state: "Conversation state survives multiple turns", key: "API key lives server-side only", phone: "Usable at phone width", limit: "Abuse limit (429 after 10 requests/min per IP)" };
  for (const [k, title] of Object.entries(crit)) {
    const r = rows.filter((x) => x.criterion === k);
    log(`  ${r.every((x) => x.ok) ? "PASS" : "FAIL"}  ${title}  (${r.filter((x) => x.ok).length}/${r.length})`);
  }
  writeFileSync(`${OUT}/REPORT.md`, "```\n" + lines.join("\n") + "\n```\n");
  writeFileSync(`${OUT}/results.json`, JSON.stringify({ rows, upstream: upstream.map(({ authorization, ...u }) => ({ ...u, authorization: authorization === `Bearer ${SECRET}` ? "<secret, matched>" : authorization })) }, null, 2));
  process.exitCode = rows.every((r) => r.ok) ? 0 : 1;
} catch (e) {
  log(`ERROR: ${e.stack ?? e}`);
  writeFileSync(`${OUT}/REPORT.md`, "```\n" + lines.join("\n") + "\n```\n");
  process.exitCode = 2;
} finally {
  await browser?.close();
  cleanup();
}
