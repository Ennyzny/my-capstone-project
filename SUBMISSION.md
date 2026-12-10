# Submission: EkoTrstika

Repo: https://github.com/Ennyzny/my-capstone-project
Live URL (production): https://my-capstone-project-alpha-jet.vercel.app
Branch preview URL: https://my-capstone-project-git-feat-scaffold-health-ennyznys-projects.vercel.app

## Task 1: app built with AI as an assistant

EkoTrstika is a Next.js (App Router) + TypeScript + Tailwind site. So far: a contact form with server-side validation and 29 tests, a routed scaffold, and a health-check page.

### Prompts used
Prompts are quoted as they were sent (messages to Claude Code are in Bosnian). They were recovered from the local Claude Code session history, not rewritten.

**1. Week 1: repo setup** (session 1)
- "pogledaj submission za week 1 i jesam li odradio kako treba" and "uradi prvu sedmicu", plus the pasted week 1 brief.
- "da, prepiši commite i uradi README improvement"
- "popravi License.md i .gitignore"

**2. Vague vs. precise drill** (session 3)
- The pasted brief for the drill (build one feature twice, vague and precise, then write WORKFLOW.md) and the mentor tips.
- "Redo round two in a fresh session and tell me what i need to screenshot for submission"
- "delete the old vague and precise branches"

Claude then wrote the two prompts below and ran each in a fresh agent with no shared context. They were written by Claude from my brief, not typed by me.

Vague round, the whole task prompt:
```text
add a contact form to this site
```
(followed by a logistics-only note: branch name, `npm install`, commit, do not push.)

Precise round, in full:
```text
Work only inside the git checkout at C:/Users/dajic/AppData/Local/Temp/claude/d0b75bc258ba8437/76c96339-5838-49e6-b25d-1c1b0fa26db5/scratchpad/wt-precise-v2 (already on branch experiment/contact-form-precise-v2). It is a Next.js + TypeScript + Tailwind site (EkoTrstika, a small business website). Do not touch any other directory or branch, and do not push.

TASK: add a contact form at /contact with fields name, email and message.

Process: explore first, then write a short plan (files, approach), then implement. Read CLAUDE.md and AGENTS.md, and read the relevant Next.js guide in node_modules/next/dist/docs before writing code. Run `npm install` first (node_modules is missing).

Constraints:
- Use the App Router under src/app/contact/. Keep pure validation logic in a separate module with no React/Next imports so it can be unit-tested.
- Validation rules: name required, 2-80 chars after trimming; email required, valid format, max 254; message required, 10-1000 chars after trimming. Whitespace-only counts as empty.
- Validation must run on the server too, not only in the browser.
- Accessibility: every field has a visible label tied to its input; error messages are linked to their field and announced; focus goes to the first invalid field after a failed submit; confirmation after success is announced.
- Preserve what the user typed when validation fails. Disable the submit button while sending.
- No new runtime dependencies. Do not use `any`. Do not console.log user input.
- Delivery (email/database) is out of scope: leave a clear TODO, and do not hide that it is a stub.

Example behavior:
- Submitting an empty form shows three errors and focuses Name.
- "a@b" as email is rejected; "a@b.co" is accepted.
- A name of "A" is rejected; "Al" is accepted. A message of 9 chars is rejected; 10 is accepted.
- After a failed submit, the fields still contain what was typed.

Verification (required, do not skip): write unit tests for the validation module and component tests for the form (Vitest + Testing Library are fine as dev dependencies), then RUN them. Also run `npm run lint`, `npx tsc --noEmit` and `npm run build`, and fix everything that fails. Break one validation rule on purpose to confirm a test fails, then restore it.

Finish by committing to the branch with Conventional Commits message(s). In your final reply report: roughly how long you spent, what you ran and the results, every problem you hit and fixed along the way (be specific, including anything the tests did not catch), and anything you could not verify.
```

**3. Scaffold and deploy** (this session)
- Pasted brief: "Deploying on day one... scaffold the app: routes, root layout, navigation, placeholder pages for every screen... Tailwind and base design tokens... connect the repo to Vercel... health-check page that renders fetched data."
- "odradi sta se trazi i poskrinaj sta treba za evaluaciju"
- "da, commituj i pushaj i sta ti treba od mene za vercel login"
- "odradi sta jos treba"
- "da, merge-uj PR"
- Follow-ups while fixing deployment: "probaj ponovo, sacuvao sam", "redeploy je gotov, probaj ponovo", "gdje su skrinovi".

### How AI assisted
I directed the work and Claude Code wrote the code. My part: choosing the tasks, giving the briefs, deciding to build the contact form twice (vague and precise) and to run each round in a fresh session, reviewing the results, and doing the Vercel setup myself (connecting the repo, turning off Deployment Protection, changing the Framework Preset from Other to Next.js, which were the two things that kept the first previews from loading). Claude's part:
- Wrote the contact form, its validator and tests, and the scaffold (layout, navigation, placeholder pages, design tokens, health-check page).
- Read `node_modules/next/dist/docs` before using Next APIs, which is how it found that `cacheComponents` requires data fetching inside `<Suspense>`.
- Ran the verification gate (lint, tsc, build, tests), checked the live preview with curl and headless Chrome, and wrote the PRs and docs.

### Manual improvements and corrections
Honest note: the changes below were made by Claude Code, after I asked it to review the AI-generated code and fix what it found. I reviewed the diffs and merged them, but I did not write them by hand.

**Review round (PR "fix: review improvements")**
1. **Misleading success message.** `ContactForm.tsx` said "Your message has been received" while the server action discards the message (delivery is a stub). That broke the CLAUDE.md rule not to hide a stub behind a success message. Now it says the message passed validation but was not delivered. The test asserts the new text.
2. **Wrong file location.** CLAUDE.md puts pure logic in `src/lib/<feature>/`, but the validator lived in `src/app/contact/`. Moved `validation.ts`, its test and the shared state to `src/lib/contact/` (`state.ts`, matching the naming rule) and updated the imports to the `@/` alias.
3. **Vitest did not know the `@/` alias.** After the move, lint, `tsc` and `next build` passed but a test file failed to import. Added the alias to `vitest.config.mts`. This is the "tests cannot see their own config" lesson again.
4. **Hard-coded colours.** The form used raw `zinc`/`red`/`green`/black classes, so its button did not match the green site. Switched to the design tokens (`bg-brand`, `text-danger`, `border-ink-muted`).
5. **Missing `maxLength`.** Inputs now use the same limits as the validator. A new test checks the attributes, and I confirmed it fails when one `maxLength` is removed.

**Earlier rounds (details in WORKFLOW.md)**
- A `sed` silently deleted the Vitest `plugins` line and all tests still passed. Lint caught the unused import.
- A constant exported from a `"use server"` file crashed `next build` while 23 tests passed.
- A wrong claim that the validator was shared by the form and the action (only the action calls it).
- The vague version `console.log`ged user input.
- Scaffold round: removed the create-next-app home page, fixed the title template so Contact is not "Contact | EkoTrstika | EkoTrstika", removed the hard-coded `Arial` body font that overrode Geist, added `.env*.local` and `.vercel` to `.gitignore`, and made the health URL validator reject non-http(s) values (with tests).

## Task 2: deploy-first scaffold

| Screen | Route | Status |
| --- | --- | --- |
| Home | `/` | placeholder |
| Products | `/products` | placeholder |
| About | `/about` | placeholder |
| Contact | `/contact` | working form (delivery is a stub, see TODO in the action) |
| Health check | `/health` | fetches live data on the server, streamed via Suspense |

The screen list is my assumption, since the spec is not in the repo. Edit `src/components/nav-links.ts` and add a route folder if the spec has more screens.

- Server Components by default. The only Client Components are `NavLinks` (active link) and `ContactForm`.
- Design tokens are in `src/app/globals.css` (`bg-surface`, `text-ink`, `bg-brand`, ...), with dark mode.
- Env vars: see `.env.example`. Real values go in `.env.local` (git-ignored) and in Vercel Project Settings. No secrets are committed.

### Vercel setup (needs your account)
1. vercel.com > Add New > Project > import `Ennyzny/my-capstone-project`. Framework preset: Next.js. No build settings to change.
2. Add `HEALTH_CHECK_URL` under Environment Variables (optional, it has a default).
3. Production branch is `main`. Every other branch and PR gets its own preview URL on each push.
4. Paste the URL at the top of this file.

### Evaluation checklist
- [x] `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test` all pass locally (50 tests).
- [x] Every screen routed (`/`, `/products`, `/about`, `/contact`, `/health` return 200 on `next start`).
- [x] `/health` renders data fetched at request time.
- [x] No secrets in the repo (`.env*` ignored, `.env.example` has placeholders only).
- [x] Preview URL loads on Vercel (all 5 routes return 200, /health shows fetched data). Needed two fixes: Deployment Protection disabled and Framework Preset changed from Other to Next.js.
- [ ] Responsive at 375px and 1280px: 1280 checked by screenshot. The layout stacks on small screens, but my headless Chrome would not go below about 500px wide, so 375 is not confirmed. Check it in DevTools.

## Screenshots (live preview)
Taken from the Vercel preview with headless Chrome. The 375px shots load the page in a 375px-wide iframe, because headless Chrome will not go below about 500px otherwise. No horizontal overflow at 375px.

| Page | 375px | 1280px |
| --- | --- | --- |
| Home | [home-375](docs/screenshots/home-375.png) | [home-1280](docs/screenshots/home-1280.png) |
| Products | [products-375](docs/screenshots/products-375.png) | [products-1280](docs/screenshots/products-1280.png) |
| About | [about-375](docs/screenshots/about-375.png) | [about-1280](docs/screenshots/about-1280.png) |
| Contact | [contact-375](docs/screenshots/contact-375.png) | [contact-1280](docs/screenshots/contact-1280.png) |
| Health | [health-375](docs/screenshots/health-375.png) (still shows "Checking...", the capture did not wait for the streamed data) | [health-1280](docs/screenshots/health-1280.png) (shows fetched data) |

## Task: 3D viewer

Live: https://my-capstone-project-alpha-jet.vercel.app/viewer. Full description, perf note and "with more time" are in the README section "3D viewer". Evidence (screenshots, perf output) is in `evidence/viewer/`.

### Prompts used
Quoted as sent (messages to Claude Code are in Bosnian).
- The pasted brief: "Ship one interactive 3D experience in the browser... At least one meaningful interaction beyond orbiting... Loads responsibly: model compressed or kept small, canvas lazy-loaded, a static fallback for reduced-motion or low-power contexts... Usable on mobile... Run it through the FE-10 lens once..."
- "kada zavrsis task i uradis sve obavezno mi posalji ili reci gdje se nalazi ovo za deliverables"
- "merge-uj PR u main", then "daj mi screenove koje cu priloziti kao dokaze i daj ovaj readme file", then "sta jos fali za predaju".

### How AI assisted
Claude Code chose the design (a reed vase viewer tied to the shop, custom accessible panel instead of leva to keep the bundle small), generated the default model with a script, wrote the scene, the pure logic with tests, the Playwright tests, the measurement script and the README. It ran lint, `tsc`, build, unit tests and e2e before pushing, and checked the live URL.

### Manual improvements and corrections
- **Bug found by the e2e tests and fixed:** when a model failed to load, the scene showed "graphics context was lost". React Three Fiber forces a context loss on purpose when it removes a canvas, and the handler treated that as a real loss. It now ignores a canvas that is no longer on the page.
- **A measurement artefact I questioned:** the first idle measurement showed 196 draw calls in 3 s. It was damping still settling after auto-rotate stopped; after waiting, idle is 0. The script now waits.
- Mutation checks: I broke the fit scale, the file size limit and the low-memory threshold once each and confirmed the tests fail.
- TODO (mine to fill in): what I reviewed, changed or decided by hand, and a check on a real phone. Mobile is not yet confirmed on a physical device; only desktop Chromium was tested.

### Evaluation checklist
- [x] Real 3D scene (React Three Fiber), deployed, live URL above.
- [x] Interaction beyond orbiting: click a part to restyle it, environment presets, drag-and-drop `.glb`.
- [x] Lazy-loaded canvas, 53.8 KB gzipped model, static poster for reduced motion, Data Saver, slow network, low memory or no WebGL.
- [x] FE-10 lens run once: +291.5 KB gzip JS only when the scene loads, 0 frames when idle, no third-party requests locally.
- [x] Lint, `tsc`, build, 344 unit tests and 6 Playwright tests pass; CI green.
- [ ] Touch and frame rate on a real phone: not confirmed.

## Task: shader hero

The home page is now a fullscreen fragment-shader hero. Description, the one-line perf/reduced-motion fallback and file map: README section "Shader hero". Evidence (results table, screenshots, what is not proven): [evidence/shader/README.md](evidence/shader/README.md). Shader source with comments: [src/lib/shader/hero-shader.ts](src/lib/shader/hero-shader.ts). Live URL: https://my-capstone-project-alpha-jet.vercel.app/ (merged in PR #12; production check in evidence/shader/README.md).

### Prompts used
- The pasted brief ("Write a fragment shader and ship it as a fullscreen hero... uniforms... readable text... devicePixelRatio capped, pauses when hidden, prefers-reduced-motion falls back...").
- "stani nemoj to raditi nego ovo" (switch from the production-hygiene brief to this one) and "obavezno nakon sto uradis task mi prilozi dokaze za evaluaciju".

### How AI assisted
Claude Code designed the look (reed aurora + stalks, tied to the shop), wrote the shader, the WebGL host component, the pure helpers and tests, and the browser check script.

### Manual improvements and corrections
Made by Claude Code during the work, from its own measurements:
- First render was nearly black (brightest pixel L 0.10); I raised the palette intensity and kept the luminance guard.
- A bad build/server (an old process still held the port) made a check look like the shader was dead; the check now asserts the running state.
- An edit that referenced an undefined GLSL function made the shader fail to compile; the page fell back to the gradient and every unit and e2e test stayed green. Only the browser check caught it.
- After it compiled again, parallel e2e workers started failing (software WebGL starved); fixed with `workers: 1` and a cheaper shader (render scale 0.6, 3-octave noise in the warp passes).
- Review: the author states that they reviewed all of the shader hero work (code, shader and evidence) before submitting. Claude Code cannot verify that. The shader source has a plain-words comment on each of its 9 sections for the mentor walk-through.

## Task: production promotion, hygiene and README

Live: https://my-capstone-project-alpha-jet.vercel.app. The README now has the env var table, architecture, decisions, production-hygiene table, cross-browser pass and the "How AI tools built this" section. Evidence: [evidence/production/](evidence/production) (`abuse.json`, `browsers.json`, screenshots), produced by [scripts/prod-check.mjs](scripts/prod-check.mjs).

### Prompts used
- The pasted brief ("Promote to production... rate limiting or input caps... maxDuration... Write the real README... Clean your Git history if needed... Submit Checkpoint 2").
- "pregledao sam sve, sve dovrsi prije nego mi prilozis dokaze koje cu staviti za evaluaciju".

### Notes
- Rate limit, input caps, output cap and `maxDuration = 60` already existed from earlier chat work; this task verified them against production and documented them.
- Git history was not rewritten: commits are already Conventional Commits and merged through PRs, and rewriting `main` would break the PR links.
- No custom domain was set up.

## Capstone: finalise and ship

Path taken: finalised the app built since Week 1 (no second deployment). The single portfolio entry is [CAPSTONE.md](CAPSTONE.md): project brief, live URL, repository, AI integration (prompt and why), testing evidence, performance and accessibility audit, deployment and operation, limits and improvements, reflection.

Live: https://my-capstone-project-alpha-jet.vercel.app. Repo: https://github.com/Ennyzny/my-capstone-project.

| Deliverable | Where |
|---|---|
| Project brief, reflection | [CAPSTONE.md](CAPSTONE.md) sections 1 and 8 |
| README with setup, architecture, AI integration, limits | [README.md](README.md), [CAPSTONE.md](CAPSTONE.md) section 3 |
| Testing evidence (370 unit tests, 65.4% line coverage, 18 of 22 components above 50%, e2e specs) | [evidence/testing/REPORT.md](evidence/testing/REPORT.md), [coverage.txt](evidence/testing/coverage.txt) |
| Lighthouse, WAVE and axe, one concrete fix | [AUDIT.md](AUDIT.md) |
| Deployment checklist, failure states, rollback, monitoring | [DEPLOYMENT.md](DEPLOYMENT.md) |

### Prompts used
- The pasted capstone brief ("Build & Deploy a Production-Ready AI-Enhanced Frontend Application").
- "radi sta se trazi i ne izmisljaj toplu vodu, donosi odluke tako da sve sto se trazi bude zadovoljeno"
- "rijesi sve sto trebas prije predaje, kada zavrsis reci mi sta je sve uradjeno i ako sta fali"

### Notes
- Claude Code added `CAPSTONE.md`, `DEPLOYMENT.md`, the coverage setup (`npm run test:coverage`) and unit tests for the header, footer, navigation, `/health`, placeholder page and poster. The author rewrote the reflection in their own words.
- The two checklist items that need the Vercel dashboard (production `GROQ_API_KEY`, branch protection on `main`) are the owner's to tick, and the checklist sign-off line is for the author to fill in.
