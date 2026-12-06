# CI run: green

- Run: https://github.com/Ennyzny/my-capstone-project/actions/runs/47589234268
- Commit: e2452ee on `feat/chat-tools`, trigger: push, result: success, 1m 19s
- Screenshot: [ci-green.png](ci-green.png)

Steps that passed: npm ci, lint, build, tsc, `npm test`, Playwright browser install, `npm run test:e2e`, report upload.

Log excerpts:

    Test Files  25 passed (25)
    1 passed (4.9s)        <- Playwright e2e

Annotations are warnings only (Node 20 action deprecation, and one unused variable in `scripts/resilience-check.mjs`).

## Blocking merges

The workflow fails the check when any step fails. To make GitHub refuse the merge, enable branch protection on `main` (Settings > Branches) and require the check `Lint, types, build, unit and e2e tests`. This is a repo setting, not code, and is not enabled by this commit.
