# WORKFLOW: vague vs. precise prompting

**Feature:** EkoTrstika contact form. Both submitted rounds ran as fresh agents with no shared context, in separate worktrees off the same base (`chore/scaffold`).

- `experiment/contact-form-vague-v2`: the whole prompt was "add a contact form to this site".
- `experiment/contact-form-precise-v2`: explore-plan-code steps, file location, validation limits, accessibility requirements, example inputs, and a required verification step (write tests, run lint, `tsc` and build, break one rule on purpose).
- I first built both rounds myself in one session. They contaminated each other (and my "vague" one was a strawman I wrote to look weak), so I deleted those branches and redid both as fresh runs.

## Correctness
Both validate on the server, trim input and keep typed values after an error. Vague-v2 is 98 lines in 3 files with 0 tests. Precise-v2 is 471 lines with 29 tests that cover the stated boundaries (name "A"/"Al", message 9/10 characters, email "a@b"/"a@b.co"). Its component tests mock `./actions`, so I also POSTed to the real Server Action with a script (not committed): 8 of 8 checks passed, including empty submit, boundaries, whitespace-only and values kept.

## Accessibility
Vague-v2 has labels and `role="alert"` errors, but no `aria-invalid` or `aria-describedby`, no focus move after a failed submit, and it replaces the form on success. Precise-v2 adds `aria-invalid`, `aria-describedby`, focus on the first invalid field and an always-rendered `role="status"` region, and tests assert them. In real Chrome, focus moved to the first invalid field only on precise-v2 (on vague-v2 it fell to the page body). No screen reader was used.

## Edge cases
Vague-v2 calls `console.log` on name, email and message, which puts personal data in server logs. Precise-v2 logs nothing and marks delivery as a visible stub. Neither sets `maxLength` or has spam protection.

## Review effort and time
The harness measured vague-v2 at 90 seconds and precise-v2 at 264 seconds. The agents guessed 5 and 10-15 minutes, so I trust the measured numbers. Lint and build passed on both, so vague-v2's gaps (PII log, unlinked errors, no tests) only show up by reading it. Precise-v2 was a longer read, but its tests answered most review questions. I did not time the fixes vague-v2 needs, so I cannot claim precise is faster end-to-end. It was about 3x slower to generate and closed gaps I would otherwise fix by hand.

## AI mistakes caught
1. Precise-v2's `sed` deleted the Vitest `plugins` line and all tests still passed. Lint caught the unused import. Tests cannot see their own config.
2. In my first attempt (since deleted), a constant exported from a `"use server"` file crashed `next build` while 23 tests passed.
3. I wrongly wrote that the validator was shared by the form and the action. Only the action calls it.
4. Both precise runs hit the same peer clash (vitest 5 needs `@types/node` 22+), and `tsc` fails on a fresh checkout until `next build` generates types.

## Not done
No v0 comparison, no second-model run, and no screen-reader test.

Rules learned are in [CLAUDE.md](CLAUDE.md).
