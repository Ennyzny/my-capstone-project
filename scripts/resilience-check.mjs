// Sabotage run for the chat's failure states, in a real browser.
//
// REAL: the production build (`next start`), the real /api/chat route, real
// Chrome (desktop + an iPhone-sized emulation), real offline switching.
// FAKE: the language model. A local server speaks Groq's streaming protocol and
// misbehaves on cue (drops the socket, stalls, sends a malformed tool call).
// It proves the app's handling, not the model's text.
//
// Order follows the brief's checklist:
//   offline before send -> kill mid-stream -> upstream dies mid-stream ->
//   429 -> malformed tool JSON -> empty reply -> first run -> slow reply
//
//   npm run build
//   npm i --no-save playwright
//   node scripts/resilience-check.mjs
// Output: evidence/resilience/*.png, REPORT.md. Exit code 1 if any check fails.
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:http";
import net from "node:net";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, devices, webkit } from "playwright";

const APP_PORT = 3196;
const LIMITED_PORT = 3195; // second instance with a 1/minute limit, for the 429 run
const PROXY_PORT = 3194; // browser -> proxy -> app, so a test can cut the live socket
const MOCK_PORT = 4020;
const APP = `http://localhost:${APP_PORT}`;
const LIMITED = `http://localhost:${LIMITED_PORT}`;
const PROXIED = `http://localhost:${PROXY_PORT}`;
const OUT = "evidence/resilience";
mkdirSync(OUT, { recursive: true });

const report = [];
const results = [];
const log = (s = "") => {
  console.log(s);
  report.push(s);
};
function check(group, name, ok, detail = "") {
  results.push({ group, name, ok });
  log(`${ok ? "PASS" : "FAIL"}  [${group}] ${name}${detail ? `  -> ${detail}` : ""}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------ fake upstream
const textOf = (m) =>
  typeof m.content === "string" ? m.content : (m.content ?? []).map((b) => b.text ?? "").join("");
const mockHits = [];

const mock = createServer((req, res) => {
  if (req.method !== "POST" || !req.url.endsWith("/chat/completions")) return res.writeHead(404).end();
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const body = JSON.parse(raw);
    const convo = body.messages.filter((m) => m.role !== "system");
    const lastUser = textOf([...convo].reverse().find((m) => m.role === "user") ?? {});
    mockHits.push(lastUser);
    const chunk = (delta, finish = null, extra = {}) =>
      "data: " +
      JSON.stringify({
        id: "chatcmpl-resilience",
        object: "chat.completion.chunk",
        created: Math.floor(Date.now() / 1000),
        model: body.model,
        choices: [{ index: 0, delta, finish_reason: finish }],
        ...extra,
      }) +
      "\n\n";
    const usage = { x_groq: { usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 } } };
    const timers = [];
    res.on("close", () => timers.forEach(clearTimeout));
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const start = () => {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
      res.write(chunk({ role: "assistant", content: "" }));
    };
    const finish = () => {
      res.write(chunk({}, "stop", usage));
      res.write("data: [DONE]\n\n");
      res.end();
    };
    const speak = (text, every = 90, from = 200) => {
      const words = text.split(/(?<= )/);
      words.forEach((w, i) => at(from + i * every, () => res.write(chunk({ content: w }))));
      return from + words.length * every;
    };

    if (/KILLUP/.test(lastUser)) {
      // The model API dies mid-reply: a few words, then the socket is destroyed.
      start();
      speak("Reed is a tall wetland plant that we", 90);
      at(700, () => req.socket.destroy());
      return;
    }
    if (/BADTOOL/.test(lastUser) && convo.at(-1)?.role === "tool") {
      // Step 2: like a real model, answer in words once the tool has failed.
      start();
      const end = speak("I couldn't run that check, so tell me again what it is for and how many you need.", 60, 100);
      at(end + 50, finish);
      return;
    }
    if (/BADTOOL/.test(lastUser)) {
      // The model "calls" scoreLead with arguments that are not valid JSON.
      start();
      at(200, () =>
        res.write(chunk({ tool_calls: [{ index: 0, id: "call_bad", type: "function", function: { name: "scoreLead", arguments: "" } }] })),
      );
      at(400, () => res.write(chunk({ tool_calls: [{ index: 0, function: { arguments: '{"purpose": gift, qty' } }] })));
      at(600, () => {
        res.write(chunk({}, "tool_calls", usage));
        res.write("data: [DONE]\n\n");
        res.end();
      });
      return;
    }
    if (/EMPTY/.test(lastUser)) {
      start();
      at(200, finish);
      return;
    }
    if (/SLOW/.test(lastUser)) {
      // Nothing for 9.5 s (past the 8 s "taking longer" threshold), then a reply.
      at(9500, () => {
        start();
        const end = speak("Thanks for waiting. Reed products are made to order.", 60, 100);
        at(end + 50, finish);
      });
      return;
    }
    if (/LONG/.test(lastUser)) {
      start();
      const end = speak(Array.from({ length: 80 }, (_, i) => `word${i + 1}`).join(" ") + " ", 100, 200);
      at(end + 50, finish);
      return;
    }
    start();
    const end = speak("Reed is a fast growing wetland plant, and we make baskets and straws from it.", 70, 200);
    at(end + 50, finish);
  });
});

// ------------------------------------------------------------------ servers
const startApp = (port, limit) =>
  spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], {
    env: {
      ...process.env,
      GROQ_API_KEY: "gsk_RESILIENCE-SECRET",
      GROQ_BASE_URL: `http://localhost:${MOCK_PORT}/openai/v1`,
      CHAT_RATE_LIMIT_PER_MIN: String(limit),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
const appLogs = [];
const apps = [startApp(APP_PORT, 1000), startApp(LIMITED_PORT, 1)];
for (const a of apps) {
  a.stdout.on("data", (d) => appLogs.push(String(d)));
  a.stderr.on("data", (d) => appLogs.push(String(d)));
}
await new Promise((r) => mock.listen(MOCK_PORT, r));

// A plain TCP pass-through. Chrome's "offline" switch does not abort a request
// that is already streaming, so to kill a connection mid-reply we reset the
// real socket here, which the browser sees as a dropped connection.
const proxied = new Set();
const proxy = net.createServer((client) => {
  const upstream = net.connect(APP_PORT, "127.0.0.1");
  proxied.add(client).add(upstream);
  client.pipe(upstream);
  upstream.pipe(client);
  const drop = () => {
    client.destroy();
    upstream.destroy();
    proxied.delete(client);
    proxied.delete(upstream);
  };
  client.on("error", drop).on("close", drop);
  upstream.on("error", drop).on("close", drop);
});
await new Promise((r) => proxy.listen(PROXY_PORT, r));
const cutConnections = () => proxied.forEach((sock) => sock.resetAndDestroy?.() ?? sock.destroy());
async function waitUp(url) {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await sleep(500);
  }
  throw new Error(`server did not start: ${url}`);
}
await waitUp(`${APP}/chat`);
await waitUp(`${LIMITED}/chat`);

let browser;

async function open(ctxOpts = {}, base = APP, engine = browser) {
  const context = await engine.newContext(ctxOpts);
  const page = await context.newPage();
  const requests = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/chat")) requests.push(JSON.parse(r.postData() ?? "{}"));
  });
  await page.goto(`${base}/chat`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector("#chat-input");
  return { context, page, requests };
}
const send = async (page, text) => {
  await page.fill("#chat-input", text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
};
const alertText = async (page) => (await page.locator('[role="log"] [role="alert"]').first().textContent()) ?? "";
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const retryBtn = (page) => page.getByRole("button", { name: /Try again/ }).first();

let exit = 0;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  // ---------------------------------------------------------------- happy path
  {
    const { context, page, requests } = await open();
    const consoleErrors = [];
    page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    page.on("pageerror", (e) => consoleErrors.push(String(e)));
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.reload();
    await page.waitForSelector("#chat-input");
    await shot(page, "01-first-run-desktop");
    check(
      "first run",
      "empty chat shows the greeting and starter prompts that go somewhere",
      (await page.getByRole("button", { name: "What can you make from reed?" }).count()) === 1,
    );
    await page.getByRole("button", { name: "What can you make from reed?" }).click();
    await page.getByText(/we make baskets and straws/).waitFor({ timeout: 8000 });
    await page.getByRole("button", { name: "Send", exact: true }).waitFor();
    await shot(page, "02-happy-path-desktop");
    check("happy path", "starter prompt gets a streamed reply", true);
    check("happy path", "no console errors or page errors", consoleErrors.length === 0, consoleErrors.join(" | "));
    const cls = await page.evaluate(() => window.__cls);
    check("happy path", `layout shift while loading and streaming is small (CLS ${cls.toFixed(3)})`, cls < 0.1);
    check("happy path", "one request carried one message", requests.length === 1 && requests[0].messages.length === 1);
    await context.close();
  }

  // 1. offline before send
  {
    const { context, page, requests } = await open();
    await context.setOffline(true);
    await send(page, "I need a gift");
    await page.locator('[role="log"] [role="alert"]').waitFor();
    const t = await alertText(page);
    await sleep(400); // let the fade-in finish before the photo
    await shot(page, "03-offline-before-send-desktop");
    check("1 offline", "designed error says the message was not sent", /Couldn't reach the assistant/.test(t) && /wasn't sent/.test(t), t);
    check("1 offline", "says what Try again will resend", /Will resend: “I need a gift”/.test(t));
    check("1 offline", "no raw browser error text shown", !/Failed to fetch|Load failed|TypeError/.test(t));
    await context.setOffline(false);
    await retryBtn(page).click();
    await page.getByText(/we make baskets and straws/).waitFor({ timeout: 8000 });
    check("1 offline", "retry after reconnecting delivers the reply", true);
    const last = requests.at(-1);
    check("1 offline", "retry resent only the failed message", last.messages.length === 1);
    check("1 offline", "the message is not duplicated on screen", (await page.getByText("I need a gift", { exact: true }).count()) === 1);
    await context.close();
  }

  // 2. connection killed mid-stream (the live socket is reset while text arrives)
  {
    const { context, page } = await open({}, PROXIED);
    await send(page, "LONG answer please");
    await page.getByText(/word3\b/).waitFor({ timeout: 8000 });
    cutConnections();
    await page.locator('[role="log"] [role="alert"]').waitFor({ timeout: 15000 });
    const t = await alertText(page);
    await sleep(400);
    await shot(page, "04-killed-mid-stream-desktop");
    check("2 mid-stream kill", "says the connection was lost and the text is incomplete", /Connection lost mid-reply/.test(t) && /incomplete/.test(t), t);
    check("2 mid-stream kill", "the partial reply stays readable", (await page.getByText(/word1\b/).count()) > 0);
    await retryBtn(page).click();
    await page.getByText(/word80/).waitFor({ timeout: 20000 });
    check("2 mid-stream kill", "retry writes the full reply", true);
    check("2 mid-stream kill", "the partial text is replaced, not duplicated", (await page.getByText(/word1\b/).count()) === 1);
    await context.close();
  }

  // 3. the model API dies mid-reply (server side)
  {
    const { context, page, requests } = await open();
    await send(page, "KILLUP please");
    await page.locator('[role="log"] [role="alert"]').waitFor({ timeout: 10000 });
    const t = await alertText(page);
    await sleep(400);
    await shot(page, "05-upstream-dies-mid-stream-desktop");
    check("3 upstream dies", "designed error: reply was cut off", /The reply was cut off/.test(t), t);
    check("3 upstream dies", "partial text is kept and marked incomplete", /incomplete/.test(t) && (await page.getByText(/Reed is a tall/).count()) > 0);
    check("3 upstream dies", "no provider or stack text reaches the screen", !/ECONNRESET|socket|stack|at /.test(t));
    // The retry button is a real button: click twice quickly, expect one request.
    const before = requests.length;
    const b = retryBtn(page);
    await b.dblclick();
    await sleep(1500);
    check("3 upstream dies", "double-clicking Try again sends exactly one request", requests.length === before + 1, `${requests.length - before} sent`);
    await context.close();
  }

  // 4. 429
  {
    const { context, page } = await open({}, LIMITED);
    await send(page, "first");
    await page.getByText(/we make baskets and straws/).waitFor({ timeout: 8000 });
    await send(page, "second");
    await page.locator('[role="log"] [role="alert"]').waitFor();
    const t = await alertText(page);
    await sleep(400);
    await shot(page, "06-rate-limited-desktop");
    check("4 rate limit", "says to slow down and names the wait", /Slow down a little/.test(t) && /\d+ seconds/.test(t), t);
    check("4 rate limit", "Try again is disabled while the wait runs", await retryBtn(page).isDisabled());
    check("4 rate limit", "button shows the countdown", /in \d+s/.test((await retryBtn(page).textContent()) ?? ""));
    await context.close();
  }

  // 5. malformed JSON from a tool
  {
    const { context, page } = await open();
    await send(page, "BADTOOL");
    await page.getByRole("group", { name: "Lead check" }).waitFor({ timeout: 8000 });
    await page.getByText(/Couldn't score this order/).first().waitFor({ timeout: 8000 });
    await page.getByText(/I couldn't run that check/).waitFor({ timeout: 8000 });
    const card = await page.getByRole("group", { name: "Lead check" }).textContent();
    await sleep(400);
    await shot(page, "07-malformed-tool-json-desktop");
    check("5 bad tool JSON", "tool card shows a designed error", /Couldn't score this order/.test(card ?? ""));
    check("5 bad tool JSON", "the bad arguments are not shown", !/gift, qty|Unexpected token|JSON/.test(card ?? ""));
    check("5 bad tool JSON", "the card offers Try again", (await retryBtn(page).count()) >= 1);
    await context.close();
  }

  // 6. empty reply
  {
    const { context, page } = await open();
    await send(page, "EMPTY");
    await page.locator('[role="log"] [role="alert"]').waitFor({ timeout: 8000 });
    const t = await alertText(page);
    await sleep(400);
    await shot(page, "08-empty-reply-desktop");
    check("6 empty reply", "not a dead end: 'No reply yet' with a retry", /No reply yet/.test(t) && (await retryBtn(page).isEnabled()));
    await context.close();
  }

  // 7. refresh after a failure
  {
    const { context, page } = await open();
    await context.setOffline(true);
    await send(page, "Left hanging");
    await page.locator('[role="log"] [role="alert"]').waitFor();
    await context.setOffline(false);
    await page.reload();
    await page.locator('[role="log"] [role="alert"]').waitFor();
    check("7 refresh", "an unanswered message still offers a retry after reload", /Will answer again: “Left hanging”/.test(await alertText(page)));
    await context.close();
  }

  // 8. slow reply
  {
    const { context, page } = await open();
    await send(page, "SLOW please");
    await page.getByText(/Taking longer than usual/).waitFor({ timeout: 12000 });
    await shot(page, "09-slow-reply-desktop");
    check("8 slow", "after 8 s the UI says it is slow and offers Stop", (await page.getByRole("button", { name: /stop/i }).count()) === 1);
    await page.getByText(/Thanks for waiting/).waitFor({ timeout: 8000 });
    check("8 slow", "the reply still arrives and the notice goes away", (await page.getByText(/Taking longer than usual/).count()) === 0);
    await context.close();
  }

  // ------------------------------------------------------------------- phone
  // Same checks in Chrome (emulating an iPhone) and, when installed, WebKit,
  // the engine behind Safari. Neither is a physical device.
  let wk = null;
  try {
    wk = await webkit.launch();
  } catch {
    log("NOTE  WebKit is not installed (npx playwright install webkit); phone checks ran in Chrome only.");
  }
  for (const [tag, engine] of [["chrome-emulated-iphone", browser], ["webkit-iphone", wk]]) {
    if (!engine) continue;
    const phone = { ...devices["iPhone 13"] };
    const { context, page } = await open(phone, APP, engine);
    await shot(page, `10-first-run-phone-${tag}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    check(`phone ${tag}`, "no horizontal scroll on a 390 px phone", !overflow);
    await context.setOffline(true);
    await send(page, "I need a gift for someone who loves eco-friendly things");
    await page.locator('[role="log"] [role="alert"]').waitFor();
    await sleep(400);
    await shot(page, `11-offline-phone-${tag}`);
    const box = await retryBtn(page).boundingBox();
    check(`phone ${tag}`, "Try again is at least 44 px tall", box !== null && box.height >= 44, box ? `${Math.round(box.height)} px` : "");
    const inView = await page.evaluate(() => {
      const f = document.querySelector("form")?.getBoundingClientRect();
      return f ? f.bottom <= window.innerHeight + 1 : false;
    });
    check(`phone ${tag}`, "the input stays on screen with the error showing", inView);
    await context.setOffline(false);
    await context.close();
  }
  await wk?.close();
} catch (e) {
  check("script", "ran to the end without throwing", false, String(e));
} finally {
  await browser?.close();
  mock.close();
  proxy.close();
  for (const a of apps) {
    try {
      if (process.platform === "win32") execSync(`taskkill /pid ${a.pid} /T /F`, { stdio: "ignore" });
      else a.kill();
    } catch {}
  }
}

const failed = results.filter((r) => !r.ok);
const leaked = appLogs.join("").includes("RESILIENCE-SECRET") || appLogs.join("").includes("gsk_RES");
check("logs", "the server log never contains the API key", !leaked);
log("");
log("Server log lines from the app (redacted by the route):");
const chatLines = appLogs.join("").split(String.fromCharCode(10)).filter((l) => l.includes("[chat]"));
for (const l of chatLines) log("  " + l.trim());
const failed2 = results.filter((r) => !r.ok);
log("");
log(`${results.length - failed2.length} of ${results.length} checks passed`);
writeFileSync(`${OUT}/REPORT.md`, "```\n" + report.join("\n") + "\n```\n");
if (failed2.length) exit = 1;
process.exit(exit);
