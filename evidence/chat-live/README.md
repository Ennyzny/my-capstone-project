# Streaming chat: live evidence (real model)

Real Chrome against the **deployed Vercel preview**, with the **real model** (`openai/gpt-oss-20b` on Groq's free tier). Nothing is mocked: browser, preview deployment, `/api/chat`, Groq.

Run: [scripts/chat-live-check.mjs](../../scripts/chat-live-check.mjs) (about 6 chat requests; do not loop it). Full log: [REPORT.md](REPORT.md). The earlier run against a fake model, which can also measure things a live model cannot (upstream cancel, the rate limit), is in [../chat/](../chat/README.md).

**Result: 19 of 19 checks pass.** The phone is an emulated viewport (375x667, touch), not a physical device.

## 1. Responses visibly stream token by token (4/4)

- Thinking indicator appears 4 ms after the click, with no text yet.
- First text at about 1.1 s, then 25 distinct lengths until the reply ends (23, 117, 199... chars); it only grows.
- Groq answers a short reply in about 100 ms, which looked like it appeared at once (the first live run failed this check for that reason). The route now releases the text word by word (`smoothStream`, 20 ms per word), which makes the streaming visible.

| Thinking | Reply |
|---|---|
| ![thinking](01-thinking.png) | ![reply](02-streamed-reply.png) |

## 2. Generation can be stopped mid-stream without breaking state (6/6)

- Stopped a list reply after 35 characters; the partial text stays, is marked "Stopped", and nothing more arrives for 800 ms.
- Input stays enabled, Send comes back, and the next message ("Thanks. Now just say OK.") is answered "OK."

| Right after Stop | Next send works |
|---|---|
| ![stop](03-after-stop.png) | ![resend](04-send-after-stop.png) |

## 3. Conversation state survives multiple turns (2/2)

- Turn 1: "My name is Mira ... remember my name." Turn 2: "What is my name?" Reply: "Your name is Mira."
- After a page refresh the conversation is restored.

| Two turns | After refresh |
|---|---|
| ![turns](05-multi-turn.png) | ![refresh](06-after-refresh.png) |

## 4. API key lives server-side only (3/3)

- No `gsk_...` key pattern in any of the 49 requests or 19 responses the browser handled.
- The browser never contacts `groq.com`, only the app's own `/api/chat`.
- An invalid request gets HTTP 400 before the model is called.

## 5. Usable at phone width (4/4)

- No horizontal scroll, 16px input font, input visible without scrolling the page, and a streamed reply ends at the bottom of the view.

| Empty | Streaming | Reply |
|---|---|---|
| ![empty](07-phone-empty.png) | ![streaming](08-phone-streaming.png) | ![reply](09-phone-reply.png) |

(The small round button on the right edge of some screenshots is Vercel's preview toolbar, not part of the app.)

## Not covered

- A physical phone, touch-swipe scrolling, and a screen reader.
- The scroll-pinning behaviour and the abuse limit are covered by the fake-model run in [../chat/](../chat/README.md), because they need long, slow replies or many requests that a live free-tier model should not be asked for.
