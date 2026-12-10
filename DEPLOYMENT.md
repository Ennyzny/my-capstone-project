# Deployment checklist, failure behaviour and rollback

Production: https://my-capstone-project-alpha-jet.vercel.app (Vercel, auto-deploys `main`).
Every pull request also gets a Vercel preview URL.

## 1. Pre-release checklist

Ticked boxes were checked against the code or the live site on 2026-12-10 (evidence in the right column). Boxes marked "owner" needed the Vercel dashboard or repository settings and were ticked on the owner's confirmation (production chat works; ruleset saved).

| # | Item | Done | Evidence |
|---|---|---|---|
| 1 | Lint, build, types and unit tests pass | [x] | `npm run lint && npm run build && npx tsc --noEmit && npm test`: 34 files, 370 tests |
| 2 | End-to-end tests pass in CI on `main` | [x] | [CI run on `main`](https://github.com/Ennyzny/my-capstone-project/actions/runs/48190833374) green for the last merge (#15), earlier run in [ci-green.md](evidence/testing/ci-green.md) |
| 3 | Coverage measured, at or above 50% | [x] | 65.4% lines, 64.4% statements; 18 of 22 component files at 50% or more ([coverage.txt](evidence/testing/coverage.txt)) |
| 4 | Lighthouse mobile at or above 90 on every page | [x] | Production: performance 97 to 100, accessibility 100, best practices 100, SEO 100 ([AUDIT.md](AUDIT.md)) |
| 5 | No WCAG 2.1 AA violations | [x] | axe: 0 violations in 28 runs; WAVE: 0 errors, 0 contrast errors |
| 6 | No secret in the repo or the browser bundle | [x] | `.env.local` is git-ignored; the only secret (`GROQ_API_KEY`) is read server-side; nothing is `NEXT_PUBLIC_`; e2e asserts the key never appears in server logs |
| 7 | Environment variables set in Vercel for Production | [x] owner | `GROQ_API_KEY` is required (see the README table). Without it `/api/chat` returns `503` and the rest of the site still works |
| 8 | AI route has abuse protection | [x] | Rate limit, input caps, output cap, 60 s limit ([README](README.md#production-hygiene-the-ai-route), [abuse.json](evidence/production/abuse.json)) |
| 9 | Failure states designed and tested | [x] | Section 2 below, [resilience report](evidence/resilience/REPORT.md) |
| 10 | Live URL smoke test | [x] | `/` and `/health` returned `200` on 2026-12-10; cross-browser pass in [browsers.json](evidence/production/browsers.json) |
| 11 | Rollback tested or at least written down | [x] | Section 3 |
| 12 | Branch protection requires the CI check on `main` | [x] owner | Repository ruleset on `main`: pull request required, CI check required (set up by the owner on 2026-12-10) |

Signed off by: Eniz Dajić  Date: 10.12.2026.

## 2. How it fails safely

The AI call is the only part that depends on a third party, so most of the list is about it. Each row is covered by a test, not just a description.

| Failure | What the user sees | What does not happen | Tested in |
|---|---|---|---|
| `GROQ_API_KEY` missing | Chat says it is not configured; the other pages work | No crash, no stack trace | `route.test.ts` |
| Browser offline when sending | "Couldn't reach the assistant", the unsent message is named, **Try again** resends only that message | No duplicate message | resilience check 1 |
| Connection drops mid-reply | The partial text stays readable and is marked incomplete; retry replaces it | No duplicated or mixed text | resilience check 2 |
| Model provider fails mid-stream | "The reply was cut off", retry offered | Provider text and stack never reach the screen or logs unredacted | resilience check 3, `errors.test.ts` |
| Rate limited (`429`) | "Slow down a little", with the wait in seconds; button disabled and counting down | No hammering of the provider | resilience check 4 |
| Model sends invalid tool arguments | The lead card shows a designed error with **Try again** | Bad arguments are not shown | resilience check 5, `tools.test.ts` |
| Empty reply | "No reply yet" with a retry | Not a dead end | resilience check 6 |
| Slow reply | After 8 s the UI says it is slow and offers **Stop** | | resilience check 8 |
| Malformed or abusive request | `400` in our own JSON shape | Never reaches the model | `validation.test.ts`, production run |
| Unexpected exception in a route | Generic message, `500` JSON | Input is never logged | `route.test.ts` |
| No WebGL, reduced motion, Data Saver (hero and viewer) | A still frame, CSS gradient or static poster | No blank box, no 3D download | `ShaderHero.test.tsx`, `evidence/viewer` |
| Page error in a route | Route error boundary with a retry button | White screen | `RouteError.test.tsx` |
| Contact delivery | The form says the message was validated **and not delivered** | No false "sent" message | `ContactForm.test.tsx` |

## 3. Rollback plan

There is no database and no migration, so a rollback is only ever "run the previous code". The deploy unit is a Vercel deployment, and old deployments are kept.

**Fastest (about a minute, no git):** Vercel dashboard > Project > Deployments > pick the last good production deployment > **Promote to Production** (Instant Rollback). Do this first when users are affected.

**Then fix `main`** so the next push does not bring the bug back:

```bash
git revert <bad-merge-commit>      # for a merge commit: git revert -m 1 <sha>
git push origin main               # Vercel redeploys; CI runs on the revert
```

**Bad environment variable** (for example a wrong `CHAT_MODEL`): fix it in Vercel > Settings > Environment Variables, then redeploy. No code change is needed; `CHAT_MODEL` and `CHAT_RATE_LIMIT_PER_MIN` exist for exactly this.

**Groq model retired or key revoked:** the chat shows its designed error and the server log shows `[chat] ... status=404` or `401`. Set `CHAT_MODEL` to another model on the same provider, or replace the key, and redeploy. The rest of the site is unaffected.

**Verify after any rollback:** `/` and `/health` return `200`, then send one message in `/chat`.

## 4. Monitoring (what exists, honestly)

- **Vercel runtime logs** show every route error. The chat route logs only a redacted summary (status and error class), never the message, the key or provider text.
- **`/health`** fetches live data on the server and renders it. It is the page to point an uptime check at (for example UptimeRobot or Vercel's own checks).
- **CI** runs lint, build, types, unit and end-to-end tests on every push and pull request.
- **Not set up:** error tracking (Sentry), alerting and analytics. A failure is found by a user, a CI run or someone reading the logs. For a small shop this is the first thing to add (see future improvements in [CAPSTONE.md](CAPSTONE.md)).
