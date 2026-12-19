import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3003";

export default defineConfig({
	testDir: "./test/e2e",
	webServer: {
		command: "pnpm run build && python3 -m http.server 3003 --bind 127.0.0.1 --directory dist",
		url: baseURL
	},
	use: {
		browserName: "chromium",
		channel: "chromium",
		baseURL
	}
});
