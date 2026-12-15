import { expect } from "@playwright/test";
import type { JSHandle, Page } from "@playwright/test";
import type { MockGamepads } from "./gamepads.ts";

/**
 * Advances the page's mocked clock, running scheduled timers, then checks the cumulative number of
 * `navigator.getGamepads()` calls since the mock was installed.
 */

export async function expectGamepadReadsAfter(page: Page, gamepads: JSHandle<MockGamepads>, milliseconds: number,
	reads: number): Promise<void> {

	await page.clock.runFor(milliseconds);
	expect(await gamepads.evaluate(mock => mock.reads)).toBe(reads);

}
