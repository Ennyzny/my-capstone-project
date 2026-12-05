# Project: EkoTrstika

## Stack
- Framework: Next.js (App Router, `src/` directory, `@/*` alias to `src/*`)
- Language: Typescript, TailwindCSS
- Testing: Vitest + Testing Library (`npm test`)
- Package manager: npm

## Conventions
- Commit messages: Conventional Commits (feat, fix, docs, chore...)
- Folder structure:
  - `src/app/<route>/` holds `page.tsx` (thin, server), client components, `actions.ts` (Server Actions), `state.ts` (shared types/constants)
  - `src/lib/<feature>/` holds pure logic (validation, formatting) with no React or Next imports
  - Tests are colocated: `foo.ts` next to `foo.test.ts`
- Code style: ESLint config from create-next-app (`npm run lint`). No `any`: use `unknown` and narrow.

## Rules learned from the vague-vs-precise drill
1. **Read the bundled docs first.** This Next.js version differs from older releases (see `AGENTS.md`). Check `node_modules/next/dist/docs/` before using a Next API.
2. **`"use server"` files may only export async functions.** Put types and constants (e.g. initial form state) in a sibling `state.ts`. Exporting a constant from `actions.ts` passes unit tests but crashes `next build` because the client sees it as `undefined`.
3. **Verification gate before every commit:** `npm run lint && npx tsc --noEmit && npm run build && npm test`. The build is not optional: tests do not run Next's server/client transforms. On a fresh checkout run `npm run build` before `npx tsc --noEmit`, because Next generates the `LayoutProps` type during the build.
4. **Validate on the server, in a pure function.** Put validation in `src/lib/<feature>/` with no React or Next imports, call it from the Server Action, and trim input first. Never rely on client-only validation. Review check: every Server Action that accepts `FormData` calls a validator before doing anything else.
5. **Forms must be accessible:** a visible `<label htmlFor>` on every field (a placeholder is not a label), the right `type` and `autoComplete`, `aria-invalid` plus `aria-describedby` pointing at the error, focus moved to the first invalid field after a failed submit, and a `role="status"` confirmation.
6. **React 19 resets uncontrolled forms after an action.** Return the submitted values in the action state and feed them back through `defaultValue`, or users lose what they typed on every validation error.
7. **Every validation limit has boundary tests** (min-1, min, max, max+1), plus whitespace-only and non-string input. Before committing a new test, break the code once and confirm it fails.
8. **Windows quirk:** run `npm test` / `vitest` from PowerShell. From Git Bash (lowercase `c:` cwd) Vitest fails with "failed to find the current suite".
9. **Dependencies:** install the latest version and fix peer conflicts properly (for example bump `@types/node`). Do not pin an old major from memory and do not use `--force`.
10. **Component tests that mock the Server Action prove nothing about it.** If a test uses `vi.mock("./actions")`, `npm run build` must also pass, and the action's logic needs its own unit test. After editing `vitest.config.mts` (or any config) with a script, re-run lint as well as the tests, because tests cannot see their own config.
11. **Never `console.log` form submissions or other user input.** It puts names, emails and messages in server logs. Review check: `grep -rn "console.log" src` returns nothing in committed code.

## Prompting rules for AI work on this repo
- State the files to touch, the constraints (limits, a11y, no new deps), example inputs and outputs, and the verification step (rule 3).
- Use plan mode or explore, then plan, then code for anything over one file.
- Keep a feature mergeable: do not claim it is done while a stub (e.g. no email delivery) is hidden behind a success message. Mark it with a `TODO` and say so in the PR.

## Getting Started
```bash
npm install
npm run dev
npm test
```
