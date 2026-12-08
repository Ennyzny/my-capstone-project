# Evidence: shader hero

Produced by `node scripts/shader-check.mjs` against `next start` (production build). Raw numbers: [results.json](results.json). Rerun it against the live URL with `node scripts/shader-check.mjs https://<url>`.

## Results (local production build)

| Check | Chromium desktop | Chromium iPhone 14 | WebKit desktop (Safari) | WebKit iPhone 14 (mobile Safari) |
|---|---|---|---|---|
| Shader runs (`data-state`) | running | running | running | running |
| Buffer / CSS size (DPR cap) | 0.6 (DPR 1) | 0.9 (DPR 3, capped at 1.5 x 0.6) | 0.6 | 0.9 (DPR 3) |
| Brightest pixel, relative luminance | 0.159 | 0.080 | 0.159 | 0.082 |
| White text on that pixel (AA needs 4.5) | 5.02 | 8.10 | 5.03 | 7.95 |
| Mouse moved across the hero: mean channel diff of the picture | 11.5 | 6.2 | 11.6 | 10.5 |
| rAF callbacks in 1 s while visible | 61 | 60 | 43 | 21 |
| Tab hidden: state / frames in 1 s | paused / 0 | paused / 0 | paused / 0 | paused / 0 |
| `prefers-reduced-motion`: state / frames in 1.5 s | static / 0 | static / 0 | static / 0 | static / 0 |
| WebGL unavailable: state, headline visible | fallback, yes | fallback, yes | fallback, yes | fallback, yes |
| Console errors | none | none | none | none |

## Screenshots

| | Desktop (Chromium) | Phone (WebKit iPhone 14) |
|---|---|---|
| Animated hero | [01-hero](chromium-desktop-01-hero.png) | [01-hero](webkit-iphone-mobile-safari-01-hero.png) |
| Reduced motion (one still frame) | [02-reduced-motion](chromium-desktop-02-reduced-motion.png) | [02-reduced-motion](webkit-iphone-mobile-safari-02-reduced-motion.png) |
| No WebGL (CSS gradient, same palette) | [03-no-webgl-gradient](chromium-desktop-03-no-webgl-gradient.png) | [03-no-webgl-gradient](webkit-iphone-mobile-safari-03-no-webgl-gradient.png) |

Other browsers: `webkit-desktop-safari-*` and `chromium-iphone-*` in this folder.

## What is not proven

- No real Safari, real iPhone or Firefox. The "Safari" rows are Playwright's WebKit build; Firefox is not installed in this environment.
- Frame rates are software WebGL (SwiftShader) with no GPU, a floor, not a phone benchmark.
- Contrast is measured on the shader alone (text hidden) at the brightest pixel in the whole hero, so it is a worst case for the text area, not a per-glyph measurement.
- The mouse "lean" is shown by the picture changing when the cursor moves; it does not measure which direction it leans.

## Gates

`npm run lint` (0 errors, 1 old warning in scripts/resilience-check.mjs), `npx tsc --noEmit`, `npm run build`, `npm test` (357 passed), `npm run test:e2e` (24 passed, three runs in a row). Mutation check: raising `MAX_DPR` from 1.5 to 3 failed 2 tests in `quality.test.ts`; restored.

Two things found along the way: (1) a typo-level shader error made the page silently fall back to the gradient while the e2e suite stayed green, so the browser check asserts `data-state="running"`; (2) the shader on the home page starved parallel Playwright workers on software WebGL, so `playwright.config.ts` now uses `workers: 1`.

## Same check on the deployed Vercel preview

Run against https://my-capstone-project-git-feat-shader-hero-ennyznys-projects.vercel.app (PR #12, CI green): [../shader-preview/results.json](../shader-preview/results.json) and screenshots in [../shader-preview/](../shader-preview).

| | Chromium desktop | Chromium iPhone | WebKit desktop | WebKit iPhone |
|---|---|---|---|---|
| State | running | running | running | running |
| White text on brightest pixel (needs 4.5) | 5.02 | 6.89 | 4.98 | 7.76 |
| Hidden tab / reduced motion frames | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| No WebGL: fallback, headline visible | yes | yes | yes | yes |
| Console errors | 0 | 0 | 0 | 0 |

The contrast measurement uses the left 70% of the hero (where the text is). The first run on the preview read white (ratio 1.0) because Vercel's preview toolbar icon sits on the right edge; it is not part of the site and is absent in production.

## Same check on production (after merge of PR #12)

https://my-capstone-project-alpha-jet.vercel.app, raw data [../shader-prod/results.json](../shader-prod/results.json), screenshots in [../shader-prod/](../shader-prod).

| | Chromium desktop | Chromium iPhone | WebKit desktop | WebKit iPhone |
|---|---|---|---|---|
| State | running | running | running | running |
| White text on brightest pixel (needs 4.5) | 5.02 | 7.32 | 5.02 | 8.18 |
| Hidden tab / reduced motion frames | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| No WebGL: fallback, headline visible | yes | yes | yes | yes |
| Console errors | 0 | 0 | 0 | 0 |

All seven routes (`/`, `/products`, `/about`, `/contact`, `/chat`, `/viewer`, `/health`) return HTTP 200 on production.
