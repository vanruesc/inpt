import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3000/pages/";

export default defineConfig({
	testDir: "./test/e2e/pages",
	tsconfig: "./tsconfig.json",
	webServer: {
		command: "node test/build.js && python3 -m http.server 3000 --bind 127.0.0.1 --directory test/e2e",
		url: baseURL
	},
	use: {
		browserName: "chromium",
		channel: "chromium",
		baseURL
	}
});
