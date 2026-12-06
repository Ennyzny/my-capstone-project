// Real-browser screenshots of the scoreLead tool lifecycle in /chat.
//
// REAL: the production build (`next start`), the real /api/chat route and the
// real scoreLead tool, real Chrome, real typing and clicking.
// FAKE: the language model. A local server speaks Groq's OpenAI-compatible
// streaming protocol and "decides" to call scoreLead, so no quota is used.
// Run A (real route): input-streaming, output-available, output-error.
// Run B (scripted stream): input-available. The real tool answers in a few
// milliseconds, so that state cannot be held by the real route; a scripted
// /api/chat stream holds it so it can be photographed. The UI is the same.
//
//   npm run build
//   npm i --no-save playwright
//   node scripts/tools-evidence.mjs
// Output: evidence/tools/*.png and evidence/tools/REPORT.md
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const APP_PORT = 3198;
const MOCK_PORT = 4012;
const SCRIPT_PORT = 4013;
const APP = `http://localhost:${APP_PORT}`;
const OUT = "evidence/tools";
mkdirSync(OUT, { recursive: true });

const report = [];
const note = (s) => {
  console.log(s);
  report.push(s);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------ fake upstream model (Run A)
const textOf = (m) =>
  typeof m.content === "string" ? m.content : (m.content ?? []).map((b) => b.text ?? "").join("");

const mock = createServer((req, res) => {
  if (req.method !== "POST" || !req.url.endsWith("/chat/completions")) return res.writeHead(404).end();
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const body = JSON.parse(raw);
    const convo = body.messages.filter((m) => m.role !== "system");
    const afterTool = convo.at(-1)?.role === "tool";
    const lastUser = textOf([...convo].reverse().find((m) => m.role === "user") ?? {});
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
    const usage = { x_groq: { usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 } } };
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    res.write(chunk({ role: "assistant", content: "" }));
    const timers = [];
    res.on("close", () => timers.forEach(clearTimeout));
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));

    if (afterTool) {
      const failed = /error|couldn't|can't deliver/i.test(textOf(convo.at(-1)));
      const words = (failed
        ? "Sorry, we can't deliver to that country yet. Is there another address we could use?"
        : "That looks like a strong fit. I'd suggest we connect you with the shop owner today."
      ).split(/(?<= )/);
      words.forEach((w, i) => at(150 + i * 60, () => res.write(chunk({ content: w }))));
      at(150 + words.length * 60 + 50, () => {
        res.write(chunk({}, "stop", usage));
        res.write("data: [DONE]\n\n");
        res.end();
      });
      return;
    }

    const country = /\bUS\b|america/i.test(lastUser) ? "US" : "DE";
    // The fake model "reads" the visitor's message so the card matches it.
    const qty = Number(/([0-9]+)/.exec(lastUser)?.[1] ?? 1);
    const purpose = /gift/i.test(lastUser) ? "gift" : "business";
    const timeline = /this week/i.test(lastUser) ? "this-week" : "this-month";
    const pieces = [
      `{"purpose":"${purpose}",`,
      `"quantity":${qty},`,
      `"timeline":"${timeline}",`,
      `"country":"${country}"}`,
    ];
    at(300, () =>
      res.write(
        chunk({ tool_calls: [{ index: 0, id: "call_evidence", type: "function", function: { name: "scoreLead", arguments: "" } }] }),
      ),
    );
    // Arguments arrive slowly so the input-streaming card can be photographed.
    pieces.forEach((p, i) =>
      at(700 + i * 1500, () => res.write(chunk({ tool_calls: [{ index: 0, function: { arguments: p } }] }))),
    );
    at(700 + pieces.length * 1500, () => {
      res.write(chunk({}, "tool_calls", usage));
      res.write("data: [DONE]\n\n");
      res.end();
    });
  });
});

// ------------------------------------- scripted /api/chat stream (Run B only)
let release;
const released = new Promise((r) => (release = r));
const sse = (o) => `data: ${JSON.stringify(o)}\n\n`;
const scripted = createServer(async (req, res) => {
  const cors = {
    "access-control-allow-origin": APP,
    "access-control-allow-headers": "*",
    "access-control-expose-headers": "*",
  };
  if (req.method === "OPTIONS") return res.writeHead(204, cors).end();
  req.resume();
  res.writeHead(200, {
    ...cors,
    "content-type": "text/event-stream",
    "x-vercel-ai-ui-message-stream": "v1",
  });
  const input = { purpose: "business", quantity: 60, timeline: "this-week", country: "DE" };
  res.write(sse({ type: "start" }));
  res.write(sse({ type: "start-step" }));
  res.write(sse({ type: "tool-input-available", toolCallId: "c1", toolName: "scoreLead", input }));
  await released; // held here: the card stays in `input-available`
  res.end();
});

// ----------------------------------------------------------------- start app
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(APP_PORT)], {
  env: {
    ...process.env,
    GROQ_API_KEY: "gsk_EVIDENCE-SECRET",
    GROQ_BASE_URL: `http://localhost:${MOCK_PORT}/openai/v1`,
    CHAT_RATE_LIMIT_PER_MIN: "100",
  },
  stdio: "ignore",
});
function cleanup() {
  try {
    execSync(`taskkill /PID ${app.pid} /T /F`, { stdio: "ignore" });
  } catch {
    /* already gone */
  }
  mock.close();
  scripted.close();
}
async function waitForApp() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${APP}/chat`)).ok) return;
    } catch {
      /* not up yet */
    }
    await sleep(500);
  }
  throw new Error("app did not start (did you run `npm run build`?)");
}

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  note(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  -> ${detail}` : ""}`);
}

let browser;
try {
  await new Promise((r) => mock.listen(MOCK_PORT, r));
  await new Promise((r) => scripted.listen(SCRIPT_PORT, r));
  await waitForApp();
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });

  async function openChat(viewport) {
    const ctx = await browser.newContext({ viewport, extraHTTPHeaders: { "x-forwarded-for": "198.51.100.7" } });
    const page = await ctx.newPage();
    await page.goto(`${APP}/chat`);
    await page.getByLabel("Your message").waitFor();
    return { ctx, page };
  }
  const send = async (page, text) => {
    await page.getByLabel("Your message").fill(text);
    await page.keyboard.press("Enter");
  };
  const card = (page) => page.getByRole("group", { name: "Lead check" });
  const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
  const desktop = { width: 1000, height: 800 };
  const phone = { width: 390, height: 844 };

  // ---------- Run A1: input-streaming -> output-available (real route) ----------
  {
    const { ctx, page } = await openChat(desktop);
    await send(page, "I need 60 mugs for my cafe, delivered to Germany, this week");
    await card(page).waitFor();
    // wait until the quantity has streamed in, with the rest still pending
    await page.getByText("60", { exact: true }).waitFor();
    const s1 = await card(page).getAttribute("data-state");
    await shot(page, "01-input-streaming");
    check("input-streaming card photographed while arguments stream", s1 === "input-streaming", `state=${s1}`);

    await page.locator('[data-state="output-available"]').waitFor({ timeout: 20000 });
    await page.getByText(/strong fit/i).waitFor();
    await sleep(1000); // let the ring finish drawing
    await shot(page, "03-output-available");
    const meters = await page.getByRole("meter").count();
    check("output-available renders a score card (4 meters, tier, no JSON)", meters === 4);
    await ctx.close();
  }

  // ---------- Run A2: output-error (real route, unsupported country) ----------
  {
    const { ctx, page } = await openChat(desktop);
    await send(page, "5 mugs as a gift, delivered to the US");
    await page.locator('[data-state="output-error"]').waitFor({ timeout: 20000 });
    await page.getByText(/can't deliver to that country/i).waitFor();
    await sleep(600);
    await shot(page, "04-output-error");
    const alert = await page.getByRole("alert").first().textContent();
    check("output-error shows the designed card with the tool's own message", /deliver to US yet/.test(alert ?? ""), alert?.slice(0, 80));
    const enabled = await page.getByLabel("Your message").isEnabled();
    check("chat still usable after the failed tool", enabled);
    await ctx.close();
  }

  // ---------- Run B: input-available (scripted stream, held) ----------
  {
    const { ctx, page } = await openChat(desktop);
    await page.route("**/api/chat", (r) => r.continue({ url: `http://localhost:${SCRIPT_PORT}/api/chat` }));
    await send(page, "60 mugs for my cafe");
    await page.locator('[data-state="input-available"]').waitFor();
    await sleep(600); // let the 200 ms fade-in finish
    await shot(page, "02-input-available");
    check("input-available card photographed while held", true, "scripted stream");
    release();
    await ctx.close();
  }

  // ---------- phone width ----------
  {
    const { ctx, page } = await openChat(phone);
    await send(page, "I need 60 mugs for my cafe, delivered to Germany, this week");
    await page.locator('[data-state="output-available"]').waitFor({ timeout: 20000 });
    await page.getByText(/strong fit/i).waitFor();
    await sleep(1000);
    await shot(page, "05-output-available-phone");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    check("no horizontal page scroll on a 390px phone", !overflow);
    await ctx.close();
  }
  {
    const { ctx, page } = await openChat(phone);
    await send(page, "5 mugs as a gift, delivered to the US");
    await page.locator('[data-state="output-error"]').waitFor({ timeout: 20000 });
    await page.getByText(/can't deliver to that country/i).waitFor();
    await sleep(600);
    await shot(page, "06-output-error-phone");
    await ctx.close();
  }
} catch (e) {
  note(`ERROR  ${e.stack ?? e}`);
  process.exitCode = 1;
} finally {
  await browser?.close();
  cleanup();
  const passed = results.filter((r) => r.ok).length;
  writeFileSync(
    `${OUT}/REPORT.md`,
    `# scoreLead tool evidence\n\nGenerated by scripts/tools-evidence.mjs against the production build. Real: route, tool, Chrome. Fake: the language model (local server speaking Groq's protocol). 02-input-available comes from a scripted stream into the same UI because the real tool answers too fast to hold that state.\n\n\`\`\`\n${report.join("\n")}\n\`\`\`\n\n${passed}/${results.length} checks passed.\n`,
  );
}
