# EkoTrstika

A small-business storefront for a shop that sells eco-friendly products made from reed (*trstika*), built as a capstone project. A visitor lands on a shader-driven home page, talks to an AI shopping assistant that qualifies their order and scores the lead, looks at a product in 3D, and can send a message through a validated contact form.

**Live (production):** https://my-capstone-project-alpha-jet.vercel.app
**Repo:** https://github.com/Ennyzny/my-capstone-project

**Capstone portfolio entry** (brief, AI integration, testing, audit, reflection): [CAPSTONE.md](CAPSTONE.md). **Deployment checklist, failure states and rollback:** [DEPLOYMENT.md](DEPLOYMENT.md).

## What works, and what is a stub

| Route | What it is | Status |
|---|---|---|
| `/` | Fullscreen fragment-shader hero | Working |
| `/chat` | Streaming AI assistant with a `scoreLead` tool (Groq, Vercel AI SDK) | Working |
| `/viewer` | 3D product viewer and mini configurator (React Three Fiber) | Working |
| `/contact` | Contact form, server-side validation, accessible | Validation works. **Delivery is a stub:** the message is validated and discarded, and the UI says so. |
| `/health` | Fetches live data on the server, streamed with Suspense | Working |
| `/products`, `/about` | Placeholder pages | **Placeholders** (no real catalogue yet) |

## Screenshots

| Home (shader hero) | Chat, streamed reply | Lead-score tool card |
|---|---|---|
| ![Home](evidence/shader/chromium-desktop-01-hero.png) | ![Chat](evidence/chat/02-streamed-reply-desktop.png) | ![Tool card](evidence/tools/03-output-available.png) |

| 3D viewer, restyled part | Home on a phone (mobile Safari, WebKit) | Contact form |
|---|---|---|
| ![Viewer](evidence/viewer/configured.png) | ![Phone](evidence/shader/webkit-iphone-mobile-safari-01-hero.png) | ![Contact](docs/screenshots/contact-1280.png) |

## Run it from a fresh clone

Needs Node 24 (what CI uses) and npm.

```bash
git clone https://github.com/Ennyzny/my-capstone-project.git
cd my-capstone-project
npm install
cp .env.example .env.local      # then put your Groq key in GROQ_API_KEY (free at console.groq.com)
npm run dev                     # http://localhost:3000
```

Without `GROQ_API_KEY` everything except `/chat` works; the chat route answers `503 The chat is not configured.` rather than crashing.

Verify it (the same gate CI runs, in this order; `build` must come before `tsc` on a fresh checkout because Next generates the `LayoutProps` type during the build):

```bash
npm run lint && npm run build && npx tsc --noEmit && npm test
npm run test:coverage                                 # same tests plus a coverage table
npx playwright install chromium && npm run test:e2e   # end-to-end, uses a fake model, no key needed
```

On Windows run `npm test` from PowerShell; from Git Bash Vitest fails with "failed to find the current suite".

## Environment variables

All are server-only. Nothing secret is ever prefixed `NEXT_PUBLIC_` (that would bundle it into the browser). Set them locally in `.env.local` (git-ignored) and on Vercel under Project Settings > Environment Variables.

| Variable | Required | Default | What it does |
|---|---|---|---|
| `GROQ_API_KEY` | For `/chat` | none | Groq API key. Read by the provider in the route handler; never sent to the browser. Missing: the route returns 503. |
| `CHAT_MODEL` | No | `openai/gpt-oss-20b` | Overrides the model id in [config.ts](src/lib/chat/config.ts) without a code change. |
| `CHAT_RATE_LIMIT_PER_MIN` | No | `10` | Requests per client IP per minute on `/api/chat`. |
| `GROQ_BASE_URL` | No | Groq's endpoint | Only for tests and proxies (the e2e suite points it at a local fake model). |
| `HEALTH_CHECK_URL` | No | a public JSON API | Endpoint the `/health` page fetches. Must be http(s); anything else is rejected. |

## Architecture

```
src/
  app/                      routes (App Router). page.tsx stays thin and server-side.
    api/chat/route.ts       the only API route: rate limit -> validate -> streamText -> UI stream
    chat/  viewer/  contact/  health/   client components + Server Actions + state.ts per route
    ShaderHero.tsx          client component that hosts the WebGL canvas
  lib/                      pure logic, no React or Next imports, unit-tested next to the code
    chat/                   config, validation, rate-limit, errors, stream, tools, lead-score
    contact/  viewer/  shader/  playground/
e2e/                        Playwright specs + a fake Groq server
scripts/                    measurement and evidence scripts (viewer perf, shader check, prod check)
evidence/  docs/            screenshots, reports and audit output that the docs link to
```

Request path for the chat: browser (`useChat`) -> `POST /api/chat` -> limiter (per IP) -> `parseChatRequest` (trims, caps, drops everything but plain text parts) -> `streamText` with the `scoreLead` tool -> UI message stream back. The model never receives anything the validator did not produce, and provider error text never reaches the browser.

## Decisions

- **Pure logic in `src/lib/<feature>/`, thin routes.** Validation, scoring, rate limiting, viewer fitting and shader sizing are plain functions with boundary tests; the routes only wire them up.
- **Validate on the server, in a pure function.** Client checks are only a convenience. `parseChatRequest` and the contact validator run before anything else.
- **Groq free tier with `openai/gpt-oss-20b`.** Zero cost and fast first token. The cost of that choice: limits apply to the whole key, so the per-IP limit is deliberately well under Groq's own.
- **Tools get their numbers from code.** The model only supplies what the visitor said to `scoreLead`; every score comes from a pure function with a Zod schema, so the model cannot invent a number.
- **Raw WebGL for the hero, R3F for the viewer.** The hero is one fragment shader, so a 3D library would add ~290 KB for nothing; the viewer needs scene graph, picking and loaders, so R3F earns its place and is lazy-loaded.
- **Best-effort in-memory rate limit** instead of Redis. See below.
- **Delivery is a stub, and says so.** Never hide an unfinished feature behind a success message.

## Production hygiene (the AI route)

`/api/chat` is the only thing that costs money, so it is the only thing protected:

| Protection | Value | Where |
|---|---|---|
| Rate limit | 10 requests / minute / IP (`CHAT_RATE_LIMIT_PER_MIN`), `429` + `Retry-After` | [rate-limit.ts](src/lib/chat/rate-limit.ts) |
| Runs before anything expensive | limiter first, then body parse, then validation, then model | [route.ts](src/app/api/chat/route.ts) |
| Input caps | 2000 chars per user message, 40 messages per request, non-JSON / forged roles / non-text parts rejected | [validation.ts](src/lib/chat/validation.ts) |
| Output cap | `maxOutputTokens` 2048, tool loop bounded to 3 steps | [config.ts](src/lib/chat/config.ts) |
| `maxDuration` | 60 s on the streaming handler | [route.ts](src/app/api/chat/route.ts) |
| Cancels upstream | Stop or closing the tab aborts the model call | `abortSignal: req.signal` |
| Key and errors | key only in the server env; provider errors are redacted before they reach the browser or the log | [errors.ts](src/lib/chat/errors.ts) |

**Honest limits.** The limiter keeps its counters in memory, so on serverless every instance has its own and they reset when an instance is recycled. It stops a runaway script or a casual abuser; it is not a hard security boundary. The production run below shows exactly that (429s arrive, but not as one clean cutoff). A hard limit needs a shared store such as Redis or Upstash. The shop's Groq key also has its own provider-side limits.

**Verified against production** ([evidence/production/abuse.json](evidence/production/abuse.json), from [scripts/prod-check.mjs](scripts/prod-check.mjs)):

- Six malformed requests (non-JSON, empty `messages`, 2001-char message, 41 messages, forged `system` role, assistant-last) all returned `400`.
- A burst of 40 requests that are rejected before the model: 14 got `400`, 26 got `429`, the first `429` at request 5, with `Retry-After: 58`. These requests never reach the model, so the test costs no credits.

## Cross-browser pass (production)

Run by [scripts/prod-check.mjs](scripts/prod-check.mjs) against the live URL, results in [evidence/production/browsers.json](evidence/production/browsers.json). Every row passed: home shader running with the headline, contact form (empty submit shows errors and focuses Name; valid submit shows the status message), a real chat reply from the live model, `/viewer` in 3D mode, and `/products`, `/about`, `/health` returning 200, with no page errors.

| Target | How it was run |
|---|---|
| Chrome desktop | Playwright Chromium, 1280x800 |
| Safari desktop | Playwright **WebKit** (not Apple's Safari app) |
| Chrome on Android | Chromium with the Pixel 7 device profile |
| Mobile Safari | Playwright **WebKit** with the iPhone 14 profile (not a physical iPhone) |

Not covered: Firefox (not installed here) and any real device. Chromium runs use software WebGL, so no frame-rate claims are made from them.

## How AI tools built this

Claude Code (in VS Code) wrote almost all of the code; I set the tasks, supplied each brief, reviewed the results, ran the Vercel setup by hand and decided what to keep. Prompts are in Bosnian; the full per-task list is in [SUBMISSION.md](SUBMISSION.md). Specifics:

- **Rules from a vague-vs-precise drill ([WORKFLOW.md](WORKFLOW.md)).** I built the contact form twice with fresh agents: the prompt "add a contact form to this site" produced 98 lines, no tests, and `console.log`ged names, emails and messages; the precise prompt (files, limits, a11y, examples, required verification) produced 471 lines and 29 tests. Those findings became the rules in [CLAUDE.md](CLAUDE.md) that every later session reads (verification gate, no `console.log` of input, validators in `src/lib`, etc.).
- **Mistakes the AI made that checks caught.** A `sed` silently deleted Vitest's `plugins` line and all tests still passed (lint caught the unused import). A constant exported from a `"use server"` file crashed `next build` while 23 tests passed. A success message said "received" while the action discarded the message. In the shader work, an edit that referenced an undefined GLSL function made the hero silently fall back to the gradient while every unit and e2e test stayed green; only a browser check that asserts the shader state caught it. Another time the shader starved parallel Playwright workers on software WebGL.
- **Where the AI was wrong about its own work.** It claimed the contact validator was shared by form and action (only the action calls it), and in this task its first production contact-form check failed because its script checked focus before the Server Action had returned, not because of a bug (it re-ran the real flow by hand to tell the two apart).
- **What I verified myself vs. what the AI reported.** Mutation checks (break the code once, confirm a test fails), the Lighthouse and axe audit ([AUDIT.md](AUDIT.md)), and reading the generated diffs. I reviewed all of it before submitting.
- **What AI is not good for here.** The assistant itself is a language model: in the production run it listed products the shop does not necessarily make (bottles, cutting boards, "knives") despite the system prompt saying not to invent products. The prompt reduces that, it does not remove it.

Supporting write-ups: [NOTES.md](NOTES.md) (hand-built ARIA components vs. shadcn), [AUDIT.md](AUDIT.md) (Lighthouse, axe, keyboard), `evidence/*/REPORT.md` (chat, tools, resilience, testing).

## Known limits

- Contact delivery is not implemented. `/products` and `/about` are placeholders.
- Rate limiting is best effort (see above).
- A reloaded chat shows the assistant's text but not tool cards, by design (stored messages are sanitised to text).
- No real-device or Firefox testing; "Safari" is Playwright's WebKit.
- No custom domain; the app is served from the Vercel project URL.

## Chat tools

The chat route ([src/app/api/chat/route.ts](src/app/api/chat/route.ts)) gives the model one server-side tool. The definition is in [src/lib/chat/tools.ts](src/lib/chat/tools.ts); the pure scoring logic and the Zod schema are in [src/lib/chat/lead-score.ts](src/lib/chat/lead-score.ts).

### `scoreLead`

Scores how good a fit a visitor's order is, once they have said what it is for and how many they want. The model supplies only what the visitor said; every number comes from code.

**Input** (Zod schema `leadInputSchema`; the model's arguments are validated against it before `execute` runs):

| Field | Type | Required | Notes |
|---|---|---|---|
| `purpose` | `"personal" | "gift" | "business"` | yes | |
| `quantity` | integer, 1 to 10000 | yes | |
| `timeline` | `"this-week" | "this-month" | "later"` | no | missing scores 0 and shows "Not given" |
| `country` | 2-letter ISO code | no | missing scores 0 and shows "Not given" |

**Returns** `LeadScore`:

```ts
{
  score: number;                 // 0..100, the sum of the factor points
  tier: "hot" | "warm" | "cold"; // >= 70, >= 40, below
  factors: { key: "purpose" | "quantity" | "timeline" | "delivery";
             label: string; points: number; max: number; detail: string }[];
  nextStep: string;
}
```

**Fails** by throwing `LeadScoringError` when `country` is not a delivery country (list in `SUPPORTED_COUNTRIES`, a placeholder to confirm with the shop owner). Try it in the chat: "I want 5 mugs for a gift, delivered to the US". Only this error's message reaches the browser. Bad model arguments and unexpected exceptions are replaced by a generic message and logged without the input.

### How a tool call renders

```
input-streaming -> input-available -> output-available
                                   -> output-error
```

[src/app/chat/LeadScoreCard.tsx](src/app/chat/LeadScoreCard.tsx) renders the part. Each state answers a different question:

| State | Question | Treatment |
|---|---|---|
| `input-streaming` | What is it doing? | "Preparing a lead check", fields appear as they arrive, the rest shimmer |
| `input-available` | With what input? | the full input, a spinner and "Scoring this order" |
| `output-available` | What came back? | score ring (SVG), tier, four factor meters, next step |
| `output-error` | What went wrong? | danger border, plain message, the input that was checked, "Try again" |

The card's outer box is the same DOM node in every state and keeps a minimum height; only the inside is re-keyed, with a 200 ms fade (off under `prefers-reduced-motion`). Approval states are not used by this tool.

Known limits: a reloaded chat shows the assistant's text but not the cards, because stored and incoming messages are sanitised to text only (so a client can never forge a tool result). Groq may send a tool call's input in one piece, in which case `input-streaming` is too brief to see; the component tests drive every state by hand.

## 3D viewer

Route: [/viewer](src/app/viewer/page.tsx). Live: https://my-capstone-project-alpha-jet.vercel.app/viewer (production).

### What I built

A 3D product viewer and mini configurator, built with React Three Fiber. It opens on a woven reed vase (the kind of product EkoTrstika sells), staged with image-based lighting and a soft contact shadow, auto-centred and auto-scaled to fit.

- **Orbit:** drag to rotate, scroll or pinch to zoom (touch works), auto-rotate with an adjustable speed.
- **Beyond orbiting:** click a part of the model (or pick it in the panel) to restyle just that part: colour, metalness, roughness, wireframe. Four environment presets (Studio, Sunset, Forest, Night) change the light and the backdrop. "Reset materials" restores the file’s own values.
- **Drop your own model:** drag any `.glb` onto the stage, or use "Open .glb…" (the keyboard-friendly way). The panel lists whatever materials the file contains. Wrong extension, empty or over 25 MB is rejected with a message; a file that cannot be parsed falls back to the vase.
- **Responsible loading:** the 3D code is a separate lazy chunk. It is not requested at all when the visitor has `prefers-reduced-motion`, Data Saver, a 2G connection, 2 GB of memory or less, or no WebGL. They get a static SVG poster, and a "Start the 3D scene" button where it is safe to offer one. A lost WebGL context stops the scene with a message instead of a blank box.

Where things are: pure logic in [src/lib/viewer/](src/lib/viewer) (fit, capability decision, file validation, material patches, presets; unit-tested), the scene in [Scene.tsx](src/app/viewer/Scene.tsx), the page UI in [Viewer.tsx](src/app/viewer/Viewer.tsx), the default model generator in [scripts/make-model.mjs](scripts/make-model.mjs), browser tests in [e2e/viewer.spec.ts](e2e/viewer.spec.ts), screenshots in [evidence/viewer/](evidence/viewer).

### Perf note (FE-10 lens)

Measured on the production build with [scripts/measure-viewer.mjs](scripts/measure-viewer.mjs) (headless Chromium, software WebGL, so frame times are a floor, not a phone benchmark). Raw output: [evidence/viewer/perf.txt](evidence/viewer/perf.txt).

| | JS over the wire (gzip) |
|---|---|
| Any other page, and `/viewer` with reduced motion | 248.5 KB |
| `/viewer` with the 3D scene | 540.0 KB (+291.5 KB, three.js + R3F + drei, lazy) |

- **Model:** 133 KB raw, 53.8 KB gzipped, 7,120 triangles, 3 draw calls. Generated by script, so there is no texture and no Draco/meshopt needed for it. Dropped models that use Draco or meshopt still load (drei fetches the decoder from its CDN only for those files).
- **No third-party requests:** the environments are built from a few emissive panels (`Lightformer`) and baked once into a 256 px cube map, not downloaded as HDRIs.
- **Frame rate:** the pixel ratio is capped at 1.5. Rendering is on demand: with auto-rotate off the scene drew **0 frames in 3 s idle**, and it is paused entirely while off screen (IntersectionObserver). With auto-rotate on, about 176 draw calls per second (3 to 4 per frame) even on software GL, and the page stayed at 60 fps for everything else. The soft shadow is rendered once, not every frame.
- **Time to scene:** about 1.8 s with software GL on localhost.
- **Memory:** materials are cloned per view and disposed on swap; dropped-file geometries, object URLs and the loader cache are released when the model changes.

Known limits: one-finger drag on the stage rotates instead of scrolling the page (it is kept to under 65 vh so there is room to scroll around it). Only `.glb` is accepted, not `.gltf` with separate files. Only standard PBR materials are editable.

### With more time

- Swap parts (for example weave pattern or lid) instead of only restyling them, and a real EkoTrstika product model with a baked texture compressed to KTX2.
- Let the shop owner publish a configuration as a share link and plug the viewer into the product pages.
- Screenshot / "copy my configuration" button, AR quick-look on phones, and a keyboard orbit mode.
- Run the same measurements on a real mid-range phone with CPU throttling in CI.

## Shader hero

Route: [/](src/app/page.tsx) (the home page). Live: https://my-capstone-project-alpha-jet.vercel.app/ (production).

A fullscreen fragment shader behind the home headline: slow reed-green aurora smoke, straw-gold where the flow is strongest, dark reed stalks swaying along the bottom, a warm glow and a gentle lean toward the cursor, then vignette and film grain. Raw WebGL1, no new dependency.

- **Shader:** [src/lib/shader/hero-shader.ts](src/lib/shader/hero-shader.ts). Nine numbered sections, each commented in plain words: noise toolbox, coordinates, mouse lean, domain-warped flow field, aurora ribbon, palette, reeds, readability guard, vignette and grain.
- **Uniforms:** `u_time` (own clock, paused while hidden), `u_resolution`, `u_mouse` (eased in JS, 0.3 s half-life).
- **Mouse:** `p += d * 0.2 * exp(-dot(d, d) * 3.0)` bends the sampled point toward the cursor, strongest near it and fading with distance.
- **Contrast is part of the design:** section 8 measures the pixel's WCAG relative luminance and scales it down above 0.15, so white text is always at least 4.5:1 whatever the flow does. Measured worst pixel: L 0.159, 5.0:1 ([evidence](evidence/shader/README.md)).
- **Responsible shipping (one line):** the drawing buffer is `min(devicePixelRatio, 1.5) × 0.6` of the CSS size and at most 1 M pixels, the loop stops when the tab is hidden or the hero is off screen, and with `prefers-reduced-motion` (or no WebGL / a lost context) it draws one still frame, or shows the same palette as a CSS gradient, with no loop at all.
- **Pure logic and tests:** [src/lib/shader/quality.ts](src/lib/shader/quality.ts) (DPR cap, pixel budget, run decision, frame-rate-independent easing) with boundary tests; [ShaderHero.test.tsx](src/app/ShaderHero.test.tsx) covers the no-WebGL fallback.
- **Browser check:** [scripts/shader-check.mjs](scripts/shader-check.mjs) runs Chromium, desktop Safari (WebKit), and iPhone 14 emulation in Chromium and WebKit, and writes [evidence/shader/results.json](evidence/shader/results.json).

Known limits: the two Safari rows are Playwright's WebKit build, not a real Safari or a real iPhone; the frame rates in the evidence come from software WebGL (SwiftShader), so they are a floor.

## Conventions
Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat`, `fix`, `docs`, `chore`...). See [CLAUDE.md](CLAUDE.md) for details.

## License
Released under the MIT License. See [License.md](License.md).
