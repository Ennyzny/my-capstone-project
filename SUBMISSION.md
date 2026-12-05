# Submission: EkoTrstika

Repo: https://github.com/Ennyzny/my-capstone-project
Live preview URL: https://my-capstone-project-git-feat-scaffold-health-ennyznys-projects.vercel.app (branch preview; production URL https://my-capstone-project-alpha-jet.vercel.app works after the PR is merged into main)

## Task 1: app built with AI as an assistant

EkoTrstika is a Next.js (App Router) + TypeScript + Tailwind site. So far: a contact form with server-side validation and 29 tests, a routed scaffold, and a health-check page.

### Prompts used
- Contact form, vague round: "add a contact form to this site".
- Contact form, precise round: explore-plan-code steps, file location, validation limits, accessibility requirements, example inputs and a verification step. Comparison in [WORKFLOW.md](WORKFLOW.md). TODO: paste the full precise prompt text here.
- Scaffold round: "Build the scaffold: routes, root layout, navigation, placeholder pages for every screen, Tailwind design tokens, a health-check page that renders fetched data, env var structure, Vercel-ready. Read the bundled Next docs first. Verify with lint, tsc, build, test."

### How AI assisted
- Generated the contact form, validator and tests, and the scaffold (layout, nav, pages, health check).
- Read `node_modules/next/dist/docs` before using Next APIs, which is how it found that `cacheComponents` requires data fetching inside `<Suspense>`.
- Ran the verification gate (lint, tsc, build, tests) and a headless-Chrome screenshot.

### Manual improvements and corrections
From the contact-form work (details in WORKFLOW.md): a `sed` that silently deleted the Vitest `plugins` line (lint caught it), a constant exported from a `"use server"` file that crashed `next build` while tests passed, a wrong claim about a shared validator, and a `console.log` of user input in the vague version.

From the scaffold round: removed the create-next-app boilerplate home page, fixed the title template so Contact is not titled "Contact | EkoTrstika | EkoTrstika", removed the hard-coded `Arial` body font that overrode Geist, added `.env*.local` and `.vercel` to `.gitignore`, and made the health URL validator reject non-http(s) values (with tests).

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
- [x] `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test` all pass locally (49 tests).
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
