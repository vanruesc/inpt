import type { Page } from "@playwright/test";
import { test as base } from "@playwright/test";
import type { Binding } from "inpt";

export { expect } from "@playwright/test";

export const test = base.extend({

	/**
	 * Opens the shared input manager fixture page before each test.
	 */

	page: async({ page }, use) => {

		await page.goto("/input-manager.html");
		await use(page);

	}

});

/**
 * Configures the fixture and clears the reset emitted by the binding change.
 *
 * @param page - The page with the attached manager.
 * @param bindings - The bindings used in the test.
 */

export async function setBindings(page: Page, bindings: Binding[]): Promise<void> {

	await page.evaluate(bindings => {

		const { manager, events } = window.inputFixture;
		manager.settings.bindings.set(bindings);
		events.length = 0;

	}, bindings);

}
