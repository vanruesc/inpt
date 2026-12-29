import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3000/pages/";

export default defineConfig({
	testDir: "./test/e2e/pages",
	tsconfig: "./tsconfig.json",
	webServer: {
		command: "node test/build.js && pnpm --dir apps/demo exec serve ../../test/e2e " +
			"-Lun --listen tcp://127.0.0.1:3000",
		url: baseURL
	},
	use: {
		browserName: "chromium",
		channel: "chromium",
		baseURL
	}
});
