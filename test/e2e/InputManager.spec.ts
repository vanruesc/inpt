import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { Binding } from "inpt";
import { PointerButton } from "../../src/enums/PointerButton.ts";
import { WheelRotation } from "../../src/enums/WheelRotation.ts";

/**
 * Configures the fixture and clears the reset emitted by the binding change.
 *
 * @param page - The page with the attached manager.
 * @param bindings - The bindings used in the test.
 */

async function setBindings(page: Page, bindings: Binding[]): Promise<void> {

	await page.evaluate(bindings => {

		const { manager, events } = window.inputFixture;
		manager.settings.bindings.set(bindings);
		events.length = 0;

	}, bindings);

}

test.beforeEach(async({ page }) => {

	await page.goto("/input-manager.html");

});

test("switches drag actions with either Ctrl key and tracks movement outside the surface", async({ page }) => {

	await setBindings(page, [
		{ input: { type: "input", input: PointerButton.MAIN }, action: "move" },
		{ input: { type: "chord", primary: PointerButton.MAIN, requires: ["Ctrl"] }, action: "resize" }
	]);

	await page.mouse.move(40, 40);
	await page.mouse.down();
	await page.keyboard.down("ControlLeft");
	await page.keyboard.down("ControlRight");
	await page.keyboard.up("ControlLeft");
	await page.mouse.move(240, 40);

	expect(await page.evaluate(() => window.inputFixture.movement)).toEqual([200]);
	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"activate:move", "deactivate:move", "activate:resize"
	]);

	await page.keyboard.up("ControlRight");
	await page.mouse.up();
	await page.mouse.move(40, 40);
	expect(await page.evaluate(() => window.inputFixture.movement)).toEqual([200]);

	await page.keyboard.down("ControlRight");
	await page.mouse.click(40, 40);
	await page.keyboard.up("ControlRight");

	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"activate:move", "deactivate:move", "activate:resize", "deactivate:resize",
		"activate:move", "deactivate:move", "activate:resize", "deactivate:resize"
	]);

});

test("consumes only a fresh shortcut press with its modifier held", async({ page }) => {

	await setBindings(page, [
		{ input: { type: "trigger", event: "press", input: "KeyS", requires: ["Ctrl"] }, action: "save" }
	]);

	await page.keyboard.down("KeyS");
	await page.keyboard.down("ControlLeft");
	await page.keyboard.down("KeyS");
	await page.keyboard.up("KeyS");
	await page.keyboard.press("KeyS");
	await page.keyboard.up("ControlLeft");

	expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["trigger:save"]);
	expect(await page.evaluate(() => window.inputFixture.keydownPrevented)).toEqual([false, false, false, true]);

});

test("consumes matching wheel input and gives vertical deltas precedence", async({ page }) => {

	await setBindings(page, [
		{ input: { type: "trigger", event: "wheel", rotation: WheelRotation.NEGATIVE_Y }, action: "zoom" },
		{ input: { type: "trigger", event: "wheel", rotation: WheelRotation.POSITIVE_X }, action: "horizontal" }
	]);

	await page.mouse.move(40, 40);
	await page.mouse.wheel(0, -10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true]);

	await page.mouse.wheel(20, 10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true, false]);
	expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["trigger:zoom"]);

});

test("uses the browser's click counts for single and double click bindings", async({ page }) => {

	await setBindings(page, [
		{ input: { type: "trigger", event: "click" }, action: "single" },
		{ input: { type: "trigger", event: "click", count: 2 }, action: "double" }
	]);

	await page.locator("#surface").dblclick();

	expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["trigger:single", "trigger:double"]);

});

test.describe("touch", () => {

	test.use({ hasTouch: true });

	test("recognizes single and double taps without triggering a mouse click action", async({ page }) => {

		await setBindings(page, [
			{ input: { type: "trigger", event: "tap" }, action: "tap" },
			{ input: { type: "trigger", event: "tap", count: 2 }, action: "double-tap" },
			{ input: { type: "trigger", event: "click" }, action: "mouse-click" }
		]);

		await page.evaluate(() => {

			// Leave room for automation latency between taps.
			window.inputFixture.manager.settings.pointer.multiClickInterval = 5000;

		});

		await page.touchscreen.tap(40, 40);
		expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["trigger:tap"]);

		await page.touchscreen.tap(40, 40);
		expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["trigger:tap", "trigger:double-tap"]);

	});

	test("fires one group tap after two overlapping contacts lift", async({ page, context }) => {

		await setBindings(page, [
			{ input: { type: "trigger", event: "tap" }, action: "tap" },
			{ input: { type: "trigger", event: "tap", pointers: 2 }, action: "pair" }
		]);

		await page.evaluate(() => {

			window.inputFixture.manager.settings.pointer.tapMaxDuration = 5000;

		});

		const session = await context.newCDPSession(page);
		const touchPoints = [{ id: 1, x: 40, y: 40 }, { id: 2, x: 80, y: 40 }];
		await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints });
		await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
		expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["trigger:pair"]);

	});

	test("discards a touch that strays or is canceled and accepts the next tap", async({ page, context }) => {

		await setBindings(page, [{ input: { type: "trigger", event: "tap" }, action: "tap" }]);

		await page.evaluate(() => {

			// Keep the contact eligible by duration while Chromium delivers the moves.
			window.inputFixture.manager.settings.pointer.tapMaxDuration = 5000;

		});

		const session = await context.newCDPSession(page);
		const start = [{ x: 40, y: 40 }];

		await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: start });
		await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 80, y: 40 }] });
		await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: start });
		await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
		expect(await page.evaluate(() => window.inputFixture.events)).toEqual([]);

		await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: start });
		await session.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
		await page.touchscreen.tap(40, 40);

		expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["reset", "trigger:tap"]);

	});

});
