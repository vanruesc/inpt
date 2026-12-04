import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3000";

export default defineConfig({
	testDir: "./test/e2e",
	webServer: {
		command: "node test/build.js && python3 -m http.server 3000 --bind 127.0.0.1 --directory test/e2e/pages",
		url: baseURL
	},
	use: {
		browserName: "chromium",
		channel: "chromium",
		baseURL
	}
});
