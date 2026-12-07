// Fake Groq upstream for the Playwright run. It speaks Groq's OpenAI-compatible
// streaming protocol so the REAL /api/chat route and the REAL scoreLead tool run
// end to end, with no network, no API key and no quota.
//
// Behaviour (decided from the last message in the conversation):
//   - last message is a tool result -> streams a short closing answer
//   - visitor's text mentions "order" -> calls scoreLead, then answers
//   - visitor's text mentions "slow"  -> streams one word every 400 ms (time to press Stop)
//   - anything else                   -> streams a plain text reply
import { createServer } from "node:http";

const PORT = Number(process.env.FAKE_GROQ_PORT ?? 4012);

const textOf = (m) =>
  typeof m.content === "string"
    ? m.content
    : (m.content ?? []).map((b) => b.text ?? "").join("");

const server = createServer((req, res) => {
  if (req.method !== "POST" || !req.url?.endsWith("/chat/completions")) {
    res.writeHead(req.url === "/health" ? 200 : 404).end();
    return;
  }
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const body = JSON.parse(raw);
    const convo = body.messages.filter((m) => m.role !== "system");
    const last = convo.at(-1);
    const lastUser = textOf([...convo].reverse().find((m) => m.role === "user") ?? {});

    const chunk = (delta, finish = null, extra = {}) =>
      "data: " +
      JSON.stringify({
        id: "chatcmpl-e2e",
        object: "chat.completion.chunk",
        created: Math.floor(Date.now() / 1000),
        model: body.model,
        choices: [{ index: 0, delta, finish_reason: finish }],
        ...extra,
      }) +
      "\n\n";
    const usage = {
      x_groq: { usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 } },
    };

    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    res.write(chunk({ role: "assistant", content: "" }));

    const timers = [];
    res.on("close", () => timers.forEach(clearTimeout));
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const finish = (reason, ms) =>
      at(ms, () => {
        res.write(chunk({}, reason, usage));
        res.write("data: [DONE]\n\n");
        res.end();
      });
    const streamText = (text, gap = 30) => {
      const words = text.split(/(?<= )/);
      words.forEach((w, i) => at(50 + i * gap, () => res.write(chunk({ content: w }))));
      finish("stop", 50 + words.length * gap + 30);
    };

    if (last?.role === "tool") {
      streamText("That looks like a strong fit. I would connect you with the shop owner today.");
      return;
    }

    if (/order/i.test(lastUser)) {
      const pieces = [
        '{"purpose":"business",',
        '"quantity":60,',
        '"timeline":"this-week",',
        '"country":"DE"}',
      ];
      at(50, () =>
        res.write(
          chunk({
            tool_calls: [
              {
                index: 0,
                id: "call_e2e",
                type: "function",
                function: { name: "scoreLead", arguments: "" },
              },
            ],
          }),
        ),
      );
      pieces.forEach((p, i) =>
        at(100 + i * 40, () =>
          res.write(chunk({ tool_calls: [{ index: 0, function: { arguments: p } }] })),
        ),
      );
      finish("tool_calls", 100 + pieces.length * 40 + 30);
      return;
    }

    if (/slow/i.test(lastUser)) {
      streamText("Reed is cut in winter, dried for weeks, then woven by hand into baskets, mats and storage boxes that last for years.", 400);
      return;
    }

    streamText("Reed makes baskets, mats and storage boxes. What are you shopping for?");
  });
});

server.listen(PORT, () => console.log(`fake groq on :${PORT}`));
