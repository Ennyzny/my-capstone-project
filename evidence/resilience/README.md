# Checkpoint 1: failure and edge states of the chat flow

Primary flow: visitor opens `/chat`, asks about reed products, gets a streamed reply (and a lead-score card when order details are given).

Reproduce: `npm run build`, then `node scripts/resilience-check.mjs` (see its header). Full log: [REPORT.md](REPORT.md). **36 of 36 checks pass.**

## What is real and what is fake

- **Real:** the production build (`next start`), the real `/api/chat` route and real `scoreLead` tool, real Chrome, real WebKit, real socket resets (a TCP proxy cuts the live connection), real offline switching.
- **Fake:** the language model. A local server speaks Groq's streaming protocol and misbehaves on cue. This proves the app's handling, not the model's text.
- **Not tested:** a physical iPhone, and the iOS on-screen keyboard. The phone runs are an iPhone 13 profile in Chrome and in WebKit (Safari's engine). `--vvh` (visual viewport height) is the keyboard fix; it is unverified on a real device.
- **Not shown here:** the live preview URL. Push the branch and open the preview to capture it.

## Failure inventory and what each one does

| Case | What the visitor sees | Evidence |
|---|---|---|
| Network down before send | "Couldn't reach the assistant. Your message wasn't sent." Try again resends only that message | [03](03-offline-before-send-desktop.png) |
| Connection killed mid-stream | Partial text stays, "Connection lost mid-reply, the text above is incomplete"; retry replaces the partial text | [04](04-killed-mid-stream-desktop.png) |
| Model API dies mid-stream | "The reply was cut off"; same retry | [05](05-upstream-dies-mid-stream-desktop.png) |
| 429 rate limit | "Slow down a little", Try again disabled with a live countdown | [06](06-rate-limited-desktop.png) |
| Malformed JSON from a tool | Tool card shows "Couldn't score this order" (bad arguments never shown), then the assistant answers in words | [07](07-malformed-tool-json-desktop.png) |
| Empty model reply | "No reply yet" with Try again (also shown after a refresh that left a message unanswered) | [08](08-empty-reply-desktop.png) |
| Slow reply (9.5 s) | After 8 s: "Taking longer than usual", Stop stays available | [09](09-slow-reply-desktop.png) |
| First run | Greeting plus three starter prompts that start the conversation | [01](01-first-run-desktop.png) |
| Route failure under `/chat` | `error.tsx` boundary, header kept, digest reference, Try again | [12](12-route-error-chat-boundary.png) |
| Route failure elsewhere | Root `error.tsx` boundary | [13](13-route-error-root-boundary.png) |
| Unknown URL | `not-found.tsx` pointing to the assistant | (unit-built, no screenshot) |
| Loading `/chat` | `ChatSkeleton` with the live panel's exact frame | CLS 0.000 measured |

Happy path: [02](02-happy-path-desktop.png), no console or page errors, CLS 0.000 across load and streaming.

Phone ([Chrome iPhone profile](11-offline-phone-chrome-emulated-iphone.png), [WebKit iPhone profile](11-offline-phone-webkit-iphone.png)): no horizontal scroll, retry button 44 px tall, input stays on screen with the error shown.

## Bugs the sabotage found (all fixed)

1. A model API drop mid-reply broke the HTTP response instead of sending an error part, so the browser said "connection lost" and the server logged nothing. Fixed with `catchStreamErrors` (`src/lib/chat/stream.ts`).
2. A 429 gave no wait, so an instant retry failed again. The body now carries `retryAfterSeconds`, and the button counts down.
3. A sync throw before the stream starts (found by reading the route, not observed in the browser) would have become a framework 500 the UI cannot describe. It now answers in the `{error}` shape, covered by a route test.
4. An unanswered message (empty reply, refresh after a failure) was a dead end. It now offers a retry.
5. Chrome's "offline" switch does not abort a stream already in flight, so my first mid-stream test never killed anything. The proxy resets the real socket instead.

## Tests

Unit and component tests for every state above (290 total). Mutation checks done: removing the double-click guard, the unanswered state, the partial-reply wording, and the stream wrapper each fail a test. The chat-level double-click test alone did not catch the missing guard (the card unmounts first), so `ChatError.test.tsx` tests it directly.
