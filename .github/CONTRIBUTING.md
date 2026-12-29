# Contributing

## Before you start

For substantial changes, discuss the approach in an issue before starting. Keep changes focused and follow existing
patterns, naming, and formatting. Add JSDoc to new classes, class members, and functions, including private members and
file-local helpers.

## Development

Run `pnpm install` from the repository root. The published library lives in `src`, and the demo lives in `apps/demo`.

- `pnpm dev` watches the library and serves the apps locally.
- `pnpm -r build` builds the library, API documentation and apps.
- `pnpm -r run lint` checks the workspace. Use `pnpm -r run format` to apply ESLint fixes.

## Testing

Add or update tests for new or changed behavior. Unit tests live in `test/unit`, with helpers in `test/support`.
Run `pnpm test` before opening a pull request. It builds the library, runs ESLint and TypeScript checks, and runs the
unit tests followed by the Chromium tests. Install Chromium with `pnpm exec playwright install --no-shell chromium`.

For focused checks, run `pnpm run test:unit` or pass a specific file to Node, such as
`node --test test/unit/core/InputManager.ts`. If the library bundle is missing or stale, run `pnpm run build:js` first.

Keep Chromium specs alongside their HTML fixtures and `*.page.ts` scripts under `test/e2e/pages`.
For a focused browser check, run `pnpm run build:js` if the library bundle is missing or stale, then run
`pnpm test:e2e`. Playwright builds the browser assets in `test/e2e/dist` and serves them with the fixtures using Python 3.

Verify changes that affect the demo in a browser when practical.

## Performance and memory

Run `pnpm run build:js` and then `node test/performance/run.js` with Chromium installed through Playwright.
The benchmark sends synthetic input through the built library and reports the median and p95 of batch averages.
Compare runs on the same machine and browser. For timing comparisons, run without profiling.
Add `--profile /tmp/inpt.cpuprofile` to capture a CPU profile you can load in Chrome DevTools.

The memory checks force garbage collection and report heap size, DOM counts, listener counts, and live library instances
during steady input, after repeated disposal, and after removing iframes. Check for counts that grow across batches.

## Pull requests

1. Create a branch from `dev`.
2. Make a focused change and update the relevant tests and documentation.
3. Run the relevant checks and open a pull request targeting `dev`. Describe what changed, why, and how you
   verified it.

## Reporting bugs

Search existing issues before opening a report. Include the affected library version, browser and OS versions, steps to
reproduce the behavior, and what you expected to happen. Provide a minimal reproducible example and include the input
device or keyboard layout when relevant.
