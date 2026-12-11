# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A Playwright + TypeScript end-to-end test suite run against live public websites (playwright.dev and others), with a GitHub Actions CI pipeline. There is no application code: `tests/` is the product. `package.json` defines no npm scripts, so use `npx playwright` directly.

## Commands

```bash
npm ci                                   # install deps
npx playwright install --with-deps       # install browsers
npx playwright test                      # run all tests (chromium is the only enabled project)
npx playwright test tests/example.spec.ts                   # single file
npx playwright test -g "<test title>"                       # single test by title
npx playwright test --project=chromium --headed             # headed
npx playwright show-report               # open HTML report (playwright-report/)
npx tsc                                  # type-check (tsconfig has noEmit)
```

## Config notes

- `playwright.config.ts`: `testDir: ./tests`, viewport 1200x600, screenshot/video/trace kept only on failure, HTML reporter. On CI: `forbidOnly`, 2 retries, 2 workers.
- Only the `chromium` project is enabled. The CI workflow lets you pick `firefox` on manual dispatch, but that run fails unless the firefox project in the config is uncommented.

## CI (`.github/workflows/playwright.yml`)

- Runs on push to main/master, on PRs to main/master (only when `tests/**`, `src/**`, the config, package files, or workflows change), and on manual `workflow_dispatch` with `browser` and `execution_mode` (headless/headed) inputs. Headed mode runs under `xvfb-run`.
- Uploads `playwright-report/` as an artifact (30-day retention).

## Writing tests against live sites

- Live data changes, so assert patterns (regexes such as `/Showing 1 – \d+ of [\d,]+ results for "apple"/`), not exact counts or products. Use `expect.poll` for values that settle after sorting or filtering.
- Prefer role- and text-based locators (`getByRole`, `getByText`).
