# Streaming chat: evidence

Real Chrome, production build (`next start`), real HTTP/SSE. The upstream model is a **local fake** that speaks Groq's (OpenAI-compatible) streaming protocol, so this proves the app's streaming, stop, state, key handling and layout, not the language model's own output. The phone is an emulated viewport (375x667, touch, mobile UA), not a physical device.

Reproduce: see the header of [scripts/chat-evidence.mjs](../../scripts/chat-evidence.mjs). Full log: [REPORT.md](REPORT.md). Raw data: [results.json](results.json).

**Result: 37 of 37 checks pass** (31 for the five evaluation criteria, 6 for the abuse limit in section 6).

## 1. Responses visibly stream token by token (5/5)

- Thinking indicator appears 2 ms after click, with no text yet.
- First text at about 1.5 s, then grows in 15 distinct steps (8, 15, 31, 40, 51, 62 chars...). It never shrinks.
- Indicator to first token: 16 DOM states recorded, none with neither dots nor text.

| Thinking, before the first token | Streamed reply |
|---|---|
| ![thinking](01-thinking-desktop.png) | ![reply](02-streamed-reply-desktop.png) |

## 2. Generation can be stopped mid-stream without breaking state (7/7)

- Partial reply stays, marked "Stopped"; nothing more arrives for 500 ms.
- Input stays enabled and Send comes back.
- The upstream connection closed 3 ms after the click (6 of 14 tokens sent), so Stop cancels the model call.
- Stop, then send again works, and the next request carries the partial reply as history.

| Right after Stop | Next send after Stop |
|---|---|
| ![stop](03-after-stop-desktop.png) | ![resend](04-send-after-stop-desktop.png) |

## 3. Conversation state survives multiple turns (3/3)

- Requests carried 1, 3 and 5 messages.
- Turn 3 answered "Your name is Mira" although the name was said in turn 1.
- A page refresh restores the conversation.

| Three turns | After refresh |
|---|---|
| ![turns](05-three-turns-desktop.png) | ![refresh](06-after-refresh-desktop.png) |

## 4. API key lives server-side only (6/6)

No screenshot: the proof is what was inspected. The test used a recognisable secret and searched for it in:

- 56 requests the browser made (URLs, headers, bodies): not found
- 44 HTML/JS/JSON responses from the server: not found
- 28 files in `.next/static`: not found
- All upstream calls did carry the key in the `Authorization` header, so the server used it
- The browser only talks to `/api/chat`; an invalid request gets HTTP 400 and never reaches the model

## 5. Usable at phone width (10/10)

- No horizontal scroll; input font is 16px (no iOS zoom); Send, input and chips are 44px or taller.
- While streaming at the bottom the view follows new text.
- Scrolling up mid-stream releases the pin: `scrollTop` stayed at 23 while text grew from 413 to 621 chars. "Jump to latest" appears and returns to the bottom.
- Stop works by touch.

| Empty | Streaming, pinned | Scrolled up, jump button | Stopped |
|---|---|---|---|
| ![empty](07-empty-phone.png) | ![pinned](08-streaming-pinned-phone.png) | ![jump](09-scrolled-up-jump-phone.png) | ![stopped](10-stopped-phone.png) |

## 6. Abuse limit: 10 requests per minute per client IP (6/6)

Not one of the five criteria; added so a public preview link cannot burn the API key unchecked.

- The first 10 requests from one IP are accepted; the 11th gets HTTP 429 with `Retry-After`.
- The upstream log shows 10 model calls for 11 requests, so the blocked one never reached the model.
- A different IP is unaffected.
- The visitor sees "Too many requests. Please wait 60 seconds and try again." with a retry button; their message stays and the input still works.

![rate limited](11-rate-limited-desktop.png)

The limit is in memory and per server instance, so on serverless hosting it is best effort (see `src/lib/chat/rate-limit.ts`).

## Not covered by this evidence

- A real model (see [../chat-live/](../chat-live/README.md) for the run against the deployed preview).
- A physical phone, and touch-swipe scrolling (the scroll test used a mouse wheel in the emulated viewport).
- A screen reader.
