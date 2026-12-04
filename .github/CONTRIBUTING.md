# Contributing

## Before you start

For substantial changes, discuss the approach in an issue before starting. Keep changes focused and follow existing
patterns, naming, and formatting. Add JSDoc to new classes, class members, and functions, including private members and
file-local helpers.

## Development

Run `pnpm install` from the repository root. The published library lives in `src`, and the demo lives in `apps/demo`.

- `pnpm dev` watches the library and demo and serves the demo locally.
- `pnpm -r build` builds the library, API documentation, and demo. The demo output is in `apps/demo/dist`.
- `pnpm run lint` checks the workspace. Use `pnpm run format` to apply ESLint fixes.

## Testing

Add or update tests for new or changed behavior. Unit tests live in `test/unit`, with helpers in `test/support`.
Run `pnpm test` before opening a pull request. It builds the workspace, runs ESLint and TypeScript checks, and runs the
unit tests followed by the Chromium tests. Install Chromium with `pnpm exec playwright install --no-shell chromium`.

For focused checks, run `pnpm run test:unit` or pass a specific file to Node, such as
`node --test test/unit/core/InputManager.ts`. If the library bundle is missing or stale, run `pnpm run build:js` first.

Add Chromium specs under `test/e2e` and their fixtures under `test/e2e/pages`. Run `pnpm test:e2e` for a focused browser
check. Playwright invokes `test/build.js` to bundle the TypeScript fixtures with esbuild, then starts a Python 3 server
to serve the fixture directory.

Verify changes that affect the demo in a browser when practical.

## Pull requests

1. Create a branch from `dev`.
2. Make a focused change and update the relevant tests and documentation.
3. Run the relevant checks and open a pull request targeting `dev`. Describe what changed, why, and how you
   verified it.

## Reporting bugs

Search existing issues before opening a report. Include the affected library version, browser and OS versions, steps to
reproduce the behavior, and what you expected to happen. Provide a minimal reproducible example and include the input
device or keyboard layout when relevant.
