# Input configurator

Edit `inpt` settings and bindings, then test them in the event inspector. Run `pnpm dev` from the repository root and open `http://127.0.0.1:3002`.

**Import JSON** opens an `inpt` settings file as a draft. Review it and select **Apply** to test it or **Discard** to restore the applied settings. Apply or discard any pending changes before using **Export JSON** to download `inpt.json`.

## Testing

Run `pnpm -r test` from the repository root to build and test the workspace. To test the configurator on its own,
build the library bundle first. The browser suite builds and serves the configurator on port 3003.

```sh
pnpm run build:js
pnpm --dir apps/configurator test
```

Install Chromium with `pnpm exec playwright install --no-shell chromium` if needed. The browser suite also requires Python 3.
