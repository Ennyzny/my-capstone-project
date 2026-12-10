# Testing evidence

Everything below was run on Windows (PowerShell) against the code in this branch.

## What is covered

| Layer | Where | What it proves |
|---|---|---|
| Component (Vitest + Testing Library) | `src/app/chat/Chat.test.tsx`, `Chat.failures.test.tsx`, `Chat.tools.test.tsx` | Chat renderer across pending ("thinking"), streaming, stopped, and every error state; text and tool parts interleaved |
| Component | `src/app/contact/ContactForm.test.tsx` | Validated form: labels, linked errors, focus on first invalid field, values kept, success announcement |
| Component | `src/app/chat/LeadScoreCard.test.tsx` | Tool-result card in all four states (input-streaming, input-available, output-available, output-error) |
| End to end (Playwright) | `e2e/chat.spec.ts` | Home -> Chat -> order message -> tool card -> streamed answer -> follow-up -> reload keeps the conversation |
| CI | `.github/workflows/ci.yml` | lint, build, tsc, unit tests and e2e on every push and PR |

Totals (updated 2026-12-10): 34 unit test files, 370 tests, plus three Playwright specs (chat, viewer, a11y). The first version of this report counted 25 files and 307 tests; later features added the rest.

**Coverage** (`npm run test:coverage`, raw output in [coverage.txt](coverage.txt)): 65.4% lines, 64.4% statements, 71.4% branches, 58.9% functions across all of `src/`. 18 of the 22 component files have a unit test at 50% statements or more. The three WebGL files (`Viewer`, `Scene`, `ModelBoundary`) are covered by the end-to-end specs, not by unit tests, and `ShaderHero` is partial (25%).

Queries use role and label (`getByRole`, `getByLabel`); the only attribute selector is `data-state`.

## The AI route is never called

- Unit tests stub `fetch` with a fake `/api/chat` stream. `vitest.setup.ts` replaces `fetch` with a function that throws, so a test that forgets to stub fails loudly instead of reaching the network.
- E2E runs the real route and real `scoreLead` tool against a local fake Groq server (`e2e/fake-groq.mjs`) through `GROQ_BASE_URL`. No key, no quota, no network.

## Renaming CSS classes does not break the tests

I changed the bubble classes in `Chat.tsx` (`rounded-2xl px-4 py-2.5` -> `rounded-3xl px-5 py-3 renamed-class`, and added `renamed-too`), then ran the chat and contact tests:

    Test Files  6 passed (6)
         Tests  41 passed (41)

The change was reverted afterwards.

## The tests can fail (CLAUDE.md rule 7), and the AI fixed it by running the suite

1. Break: stop rendering tool parts in `Chat.tsx`.
   - `npm test`: 2 failed (`Chat.tools.test.tsx`: "walks input-streaming -> ..." and "a failed tool shows the designed error card ..."), 305 passed.
   - A first version of the break (`&& false`) did not compile; `npm run build` rejected it, so the build gate works too.
2. Second break that compiles (`part.type === "tool-scoreLead" && part.toolCallId === ""`):
   - `npm run test:e2e`: failed on `getByRole('group', { name: 'Lead check' })` not visible.
3. Fix: read the failure output, reverted the change, re-ran everything: lint 0 errors, build ok, tsc ok, 307/307 unit tests, 1/1 e2e.

A real test bug was also found and fixed this way: the first e2e run reloaded the page while the reply was still streaming. The chat saves when a turn settles (not per token), so the test now waits for `aria-busy="false"` before reloading.

## CI

See `ci-green.md` in this folder for the run link and log excerpt.
