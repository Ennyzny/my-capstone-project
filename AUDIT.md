# Audit: performance and accessibility (FE-11)

Before: https://my-capstone-project-alpha-jet.vercel.app (production deploy of `main` before this change). After: the Vercel preview of this branch, https://my-capstone-project-git-fix-a11y-perf-audit-ennyznys-projects.vercel.app.
Pages audited: `/`, `/products`, `/about`, `/contact`, `/chat`, `/viewer` (and `/health` for axe and keyboard).

## TL;DR

| | Before | After |
|---|---|---|
| Lighthouse mobile **accessibility** | 96 on `/contact`, 100 elsewhere | **100 on all 6 pages** |
| Lighthouse mobile **performance** | 97 to 100 (lowest: `/chat` 97) | **97 to 100** (lowest: `/chat` 97, unchanged) |
| axe-core violations (7 pages x light/dark x 375/1280 px = 28 runs) | **2** (contrast, `/contact` dark) | **0** |
| Tab stops before the page content (every page) | 8 | **1** (skip link, then straight to content) |
| Visible focus indicator on every Tab stop | no: default 1 px UA ring on links, inputs, buttons | **yes: one 2 px ring, 6.5:1 light / 9:1 dark** |
| Streamed chat reply announced politely | partly (status said "replying", nothing at the end) | **yes: polite log, "Reply complete" / "Reply stopped"** |
| Keyboard-reachable Stop | yes (next Tab stop) | yes, **plus Esc inside the field** |
| 3D viewer usable without a mouse | no | **yes: focusable, arrow keys rotate, +/- zoom** |
| Primary flow by keyboard alone | yes but long | **yes, tested in CI** |

**Honest scope notes (read these):**

1. **Before and after are both measured on deployed sites**: before = production (`main`), after = the Vercel preview of this branch (`fix/a11y-perf-audit`), same Lighthouse mobile preset. I also measured the old and the new code on a local production build (raw reports not committed, they are 18 MB of JSON) as a cross-check; the numbers agree. **The preview scores SEO 60 on every page only because Vercel previews send `X-Robots-Tag: noindex`** (Lighthouse audit `is-crawlable`); production does not send that header, and SEO was 100 before, so SEO is left out of the preview comparison below. After the merge I re-ran everything on production: **SEO is 100 on all six pages again**, which confirms the explanation, together with Accessibility 100 on all six, Performance 97 to 100, and axe 0 violations (`docs/audit/after-prod/axe.json`).
2. **WAVE was run through its public web tool**, before (production) and after (preview): 0 errors and 0 contrast errors both times, AIM score 10/10. The extension itself cannot be driven from this environment, so axe-core (the same family of WCAG rules, 0 violations after) is also used and now runs in CI.
3. Lighthouse numbers move by a few points between identical runs. `/viewer` performance was 97, 100, 93 on three runs of nearly the same code (TBT 200, 70, 310 ms), so treat differences under about 5 points as noise.

## Method

| Step | Tool | Where the output is |
|---|---|---|
| Lighthouse, mobile (Moto G Power emulation, simulated slow 4G, 4x CPU slowdown), 4 categories | `scripts/audit/lighthouse.sh` | `docs/audit/before/` (production) and `docs/audit/after/` (preview), `*.report.html` |
| Score tables | `scripts/audit/summarize.mjs` | below |
| Lighthouse screenshots | `scripts/audit/shoot-reports.mjs` | `docs/audit/screenshots/before/`, `.../after/` (preview), `.../after-local/` |
| axe-core, WCAG 2.0/2.1/2.2 A+AA + best-practice, light and dark, 375 and 1280 px | `scripts/audit/axe.mjs` | `docs/audit/before/axe.json`, `docs/audit/after/axe.json` |
| Keyboard-only pass (Tab, Shift+Tab, Enter, Esc, arrows; no mouse) | `scripts/audit/keyboard.mjs`, `keyboard-shots.mjs` | `docs/audit/keyboard-after.txt`, `docs/audit/screenshots/*-keyboard/` |
| Regression tests (run in CI with the other e2e tests) | `e2e/a11y.spec.ts` | 18 tests: 14 axe + 4 keyboard |

## Before and after scores

Lighthouse mobile. Performance / Accessibility / Best practices (SEO omitted from the preview columns, see note 1; on production after the merge it is 100 on every page).

| Page | Before (production) | After (preview) | **After (production, merged)** | Local build, old code | Local build, fixed |
|---|---|---|---|---|---|
| `/` | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 |
| `/products` | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 |
| `/about` | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 |
| `/contact` | 100 / **96** / 100 | 100 / **100** / 100 | 100 / **100** / 100 | 100 / **96** / 100 | 100 / **100** / 100 |
| `/chat` | 97 / 100 / 100 | 97 / 100 / 100 | 97 / 100 / 100 | 90 / 100 / 100 | 90 / 100 / 100 |
| `/viewer` | 100 / 100 / 100 | 100 / 100 / 100 | 100 / 100 / 100 | 97 / 100 / 100 | 93 / 100 / 100 (noise, see note 3) |

Core metrics, deployed before to deployed after (Lighthouse mobile, simulated throttling):

| Page | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---|---|---|---|
| `/` | 0.9 to 1.1 s | 0.9 to 1.1 s | 80 to 60 ms | 0 to 0 | 1.0 to 1.5 s |
| `/products` | 0.9 to 0.9 s | 0.9 to 0.9 s | 60 to 40 ms | 0 to 0 | 1.3 to 1.2 s |
| `/about` | 0.9 to 0.9 s | 0.9 to 0.9 s | 50 to 70 ms | 0 to 0 | 1.3 to 1.3 s |
| `/contact` | 0.9 to 0.9 s | 0.9 to 0.9 s | 40 to 50 ms | 0 to 0 | 1.2 to 0.9 s |
| `/chat` | 0.9 to 0.9 s | **2.4 to 2.5 s** | 80 to 100 ms | 0 to 0 | 1.5 to 1.6 s |
| `/viewer` | 0.9 to 1.0 s | 0.9 to 1.0 s | 60 to 80 ms | 0 to 0 | 1.7 to 1.2 s |

The performance deltas are within run-to-run noise (about 0.2 s on FCP/LCP, 30 ms on TBT): the change was about accessibility and is not meant to move performance, and the point of these numbers is that **it did not make anything slower**. The measurable gain is `/contact` Accessibility 96 to 100.

### Lighthouse screenshots (mobile)

Final check on **production after the merge** (all four categories, SEO 100): [`/contact`](docs/audit/screenshots/after-prod/contact.png), [`/chat`](docs/audit/screenshots/after-prod/chat.png), [`/`](docs/audit/screenshots/after-prod/home.png), [`/products`](docs/audit/screenshots/after-prod/products.png), [`/about`](docs/audit/screenshots/after-prod/about.png), [`/viewer`](docs/audit/screenshots/after-prod/viewer.png).

![Lighthouse mobile, production after merge, /contact](docs/audit/screenshots/after-prod/contact.png)

**`/contact`: the fix (Accessibility 96 → 100)**

| Before (production) | After (preview) |
|---|---|
| ![Lighthouse mobile, /contact, before: Accessibility 96](docs/audit/screenshots/before/contact.png) | ![Lighthouse mobile, /contact, after: Accessibility 100](docs/audit/screenshots/after/contact.png) |

**`/chat`: the heaviest page (Performance 97 before and 97 after; 90 on the local build both times)**

| Before (production) | After (preview) |
|---|---|
| ![Lighthouse mobile, /chat, before](docs/audit/screenshots/before/chat.png) | ![Lighthouse mobile, /chat, after](docs/audit/screenshots/after/chat.png) |

**The other pages (unchanged at 100, shown so nothing regressed)**

| Page | Before (production) | After (preview) |
|---|---|---|
| `/` | ![home before](docs/audit/screenshots/before/home.png) | ![home after](docs/audit/screenshots/after/home.png) |
| `/products` | ![products before](docs/audit/screenshots/before/products.png) | ![products after](docs/audit/screenshots/after/products.png) |
| `/about` | ![about before](docs/audit/screenshots/before/about.png) | ![about after](docs/audit/screenshots/after/about.png) |
| `/viewer` | ![viewer before](docs/audit/screenshots/before/viewer.png) | ![viewer after](docs/audit/screenshots/after/viewer.png) |

### WAVE (wave.webaim.org, run on the deployed sites)

| Page | Errors (before / after) | Contrast errors (before / after) | Alerts (before / after) | AIM score (before / after) |
|---|---|---|---|---|
| `/` | 0 / 0 | 0 / 0 | 1 / 1 | 10 / 10 |
| `/contact` | 0 / 0 | 0 / 0 | 1 / 1 | 10 / 10 |
| `/chat` | 0 / 0 | 0 / 0 | 1 / 1 | 10 / 10 |
| `/viewer` | 0 / 0 | 0 / 0 | 1 / 1 | 10 / 10 |

The one alert on every page is **Redundant link**: the logo and the "Home" link both go to `/`. Justified and left as is: they are separate, labelled controls in different places (logo vs. nav), and removing "Home" would make the nav list inconsistent. WAVE runs in the default light scheme, so it did not see the dark-mode contrast problem on `/contact`; axe did (finding 1 below).

After the change WAVE also lists "Skip link" and "Skip link target" under Features, and the chat page shows the `role="log"` live region.

| Before (production) | After (preview) |
|---|---|
| ![WAVE /contact before](docs/audit/screenshots/wave-before/contact.png) | ![WAVE /contact after](docs/audit/screenshots/wave-after/contact.png) |
| ![WAVE /chat before](docs/audit/screenshots/wave-before/chat.png) | ![WAVE /chat after](docs/audit/screenshots/wave-after/chat.png) |

More: [home before](docs/audit/screenshots/wave-before/home.png) / [after](docs/audit/screenshots/wave-after/home.png), [viewer before](docs/audit/screenshots/wave-before/viewer.png) / [after](docs/audit/screenshots/wave-after/viewer.png).

## What was found, and what changed

| # | Finding | How it was found | Fix | Re-verified by |
|---|---|---|---|---|
| 1 | **Colour contrast** on `/contact` ("All fields are required."): hard-coded `text-zinc-600 dark:text-zinc-400` bypassed the design tokens, so in dark mode it was grey on near-black. Lighthouse A11y 96. | Lighthouse `color-contrast`, axe (dark) | Use the token `text-ink-muted` (already AA in both schemes). [`contact/page.tsx`](src/app/contact/page.tsx) | Lighthouse 96 to 100; axe dark `/contact` 1 to 0; e2e axe test |
| 2 | **No skip link**: 8 Tab stops (logo plus 7 nav links) before any content on every page, WCAG 2.4.1 Bypass Blocks. Lighthouse cannot see this. | Keyboard pass (tab order printed in `keyboard-after.txt`) | "Skip to main content" link, hidden until focused, targets a `#main-content` wrapper in [`layout.tsx`](src/app/layout.tsx) | Keyboard pass: skip link is Tab stop 1; e2e test presses Enter then Tab and lands in the first form field |
| 3 | **Inconsistent focus indicators**: nav links had a 2 px ring, but logo, home CTAs, the contact inputs and button fell back to the browser's thin 1 px default (hard to see, WCAG 2.4.7 / 1.4.11). | Keyboard pass printed the computed outline per stop | One global `:focus-visible { outline: 2px solid var(--brand); offset 2px }` in [`globals.css`](src/app/globals.css); existing component rings still win | e2e test asserts a 2 px outline on 11 consecutive Tab stops |
| 4 | **Chat output announcement** was thin: a status line said "replying" but the end of a reply was silent, and the log's politeness was implicit. | Review of [`Chat.tsx`](src/app/chat/Chat.tsx) against the AI brief | Log is explicitly `aria-live="polite" aria-relevant="additions"`, and stays `aria-busy` while tokens stream (so a screen reader reads the finished reply once instead of every token). The status region now says "Assistant is thinking", "Assistant is replying", "Reply complete" or "Reply stopped". | e2e test follows the status text through a full turn |
| 5 | **Stop control**: already the next Tab stop and labelled "Stop generating", but needed a pointer-free shortcut while typing. | Keyboard pass | `Esc` in the message field stops a running reply; the hint under the field says so while busy. | e2e: Tab to Stop, Enter stops, focus returns to the field; then Esc stops a second reply |
| 6 | **3D viewer was mouse-only** (canvas not focusable, no name), WCAG 2.1.1. | Review of [`Scene.tsx`](src/app/viewer/Scene.tsx) | Canvas is a Tab stop with an accessible name; arrow keys orbit, `+` / `-` zoom. [`Scene.tsx`](src/app/viewer/Scene.tsx) | e2e test focuses and drives it; screenshot `08-viewer-keyboard-orbit-focus.png` |

Already fine, so left alone: landmarks (`header`, `nav` with a label, one `main` per page, `footer`), labels on every field, `aria-invalid` / `aria-describedby` and focus on the first invalid field in the contact form, `lang="en"`, no images (so no alt-text or image-sizing issues), **CLS 0 on every page** (the chat skeleton matches the live panel's frame), 44 px touch targets, `prefers-reduced-motion` respected.

### Keyboard evidence

Tab order before (from the old build, identical to the deployed site):

```
/  1. EkoTrstika  2. Home  3. Products  4. About  5. Contact  6. Chat  7. 3D  8. Health  9. See products  10. Contact us
```

After ([full transcript](docs/audit/keyboard-after.txt)):

```
/  1. Skip to main content  2. EkoTrstika  3. Home ... 9. Health  10. See products  11. Contact us
```

Screenshots, before: [`docs/audit/screenshots/before-keyboard/`](docs/audit/screenshots/before-keyboard). After: [`docs/audit/screenshots/after-keyboard/`](docs/audit/screenshots/after-keyboard):

| File | Shows |
|---|---|
| `01-first-tab-stop-home` | the skip link on the first Tab press |
| `02-nav-focus-ring`, `03-cta-link-focus` | the unified 2 px focus ring |
| `04-contact-empty-submit-focus-first-error` | empty submit by keyboard: focus moves to the first invalid field |
| `05-contact-dark-contrast` | the contrast fix in dark mode |
| `06-chat-streaming-stop-focused` | mid-stream, Stop focused with its ring, "Esc to stop" in the hint |
| `07-chat-after-keyboard-stop` | after pressing Enter on Stop |
| `08-viewer-keyboard-orbit-focus` | the 3D canvas focused and rotated with arrow keys |

Primary flow completable by keyboard alone (home, Tab to **Chat**, Enter, type, Enter, Tab to **Stop**, Enter, type, Enter): verified by `keyboard.mjs` and by `e2e/a11y.spec.ts`.

## Performance

The pages were already at 97 to 100, so there was little to win. What the audit shows:

| Item | Finding | Decision |
|---|---|---|
| JS payload | About 250 KB gzip on every page (React + Next runtime: `react-dom` 74 KB, Next client 101 KB). Lighthouse "unused JavaScript" (about 110 to 130 KiB) points at those two framework chunks, not at app code. The 3D code (+292 KB) is already a lazy chunk and is not loaded for reduced-motion, Data Saver or low-memory visitors ([README perf note](README.md)). | Justified, nothing to cut without dropping the framework. |
| Render-blocking CSS | One 62 KB stylesheet, estimated 110 to 150 ms. | Left: Next inlines/optimises it; the effect on FCP is already 0.8 to 0.9 s. |
| Layout shift | CLS 0 on all pages. | None needed. |
| Images | None on any page. | n/a |
| **`/chat` LCP 2.4 s deployed (3.5 s local, throttled)** | LCP element is the assistant greeting bubble. The chat panel mounts only after hydration (it reads `localStorage`), so the text appears when the chat chunk has loaded, and a skeleton with grey bars shows until then. | **Tried and reverted:** rendering the greeting as real text inside the skeleton did not change the measured LCP (3.5 to 3.3 s, inside the noise), because Chrome still reports the live bubble that replaces it. Left as a known limit; the next step would be rendering the greeting on the server outside the client component. Score stays at or above 90. |

## Verification

All run on the final code:

```
npm run lint                      0 errors (1 old warning in scripts/resilience-check.mjs)
npx tsc --noEmit                  clean
npm run build                     ok
npm test  (PowerShell)            29 files, 344 tests pass
npx playwright test               24 pass (6 existing e2e + 18 new accessibility tests)
axe-core on the deployed preview  0 violations in 28 runs (7 pages, light/dark, 375/1280 px)
```

The new tests were checked to fail on the old code: run against the deployed "before" site, the dark-mode `/contact` axe test, the skip-link test, the focus-indicator test and the viewer keyboard test all fail (the chat test also fails there, but that site uses the real model, so that one proves less).

## How to re-run

```bash
bash scripts/audit/lighthouse.sh <url> docs/audit/<name>      # Lighthouse mobile, all pages
node scripts/audit/summarize.mjs docs/audit/<name> --details  # scores and failing audits
node scripts/audit/shoot-reports.mjs docs/audit/<name> docs/audit/screenshots/<name>
node scripts/audit/axe.mjs <url> docs/audit/<name>/axe.json
node scripts/audit/keyboard.mjs <url>
npx playwright test e2e/a11y.spec.ts                          # needs a build first
```
