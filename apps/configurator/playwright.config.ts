import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3003";

export default defineConfig({
	testDir: "./test/e2e",
	webServer: {
		command: "pnpm run build && pnpm exec serve dist -Lun --listen tcp://127.0.0.1:3003",
		url: baseURL
	},
	use: {
		browserName: "chromium",
		channel: "chromium",
		baseURL
	}
});
