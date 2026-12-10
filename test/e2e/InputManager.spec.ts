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

test("polls one standard gamepad, rearms after reset, and clears disconnected buttons", async({ page }) => {

	await setBindings(page, [
		{ action: "held", kind: "hold", input: "gamepad:South" },
		{ action: "down", kind: "press", input: "gamepad:South" },
		{ action: "up", kind: "release", input: "gamepad:South" }
	]);

	const events = await page.evaluate(() => {

		const { manager, gamepad, events } = window.inputFixture;

		/**
		 * Creates a snapshot with the standard mapping's south button at index zero.
		 */

		const pad = (index: number, mapping: string, pressed: boolean) => ({
			index,
			id: String(index),
			mapping,
			connected: true,
			buttons: [{ pressed }]
		});

		const pads: (ReturnType<typeof pad> | null)[] = [
			pad(0, "", true),
			pad(1, "standard", false),
			pad(2, "standard", true)
		];

		Object.defineProperty(navigator, "getGamepads", { value: () => pads });

		gamepad.update(0);
		pads[1] = pad(1, "standard", true);
		gamepad.update(1);
		gamepad.update(2);
		manager.handleEvent(new Event("blur"));
		gamepad.update(3);
		pads[1] = pad(1, "standard", false);
		gamepad.update(4);
		pads[1] = pad(1, "standard", true);
		gamepad.update(5);

		pads[1] = null;
		pads[2] = pad(2, "standard", false);
		gamepad.update(6);
		pads[2] = pad(2, "standard", true);
		gamepad.update(7);
		pads[2] = pad(2, "standard", false);
		gamepad.update(8);
		pads[2] = pad(2, "standard", true);
		gamepad.update(9);
		gamepad.dispose();
		gamepad.update(10);

		return events;

	});

	expect(events).toEqual([
		"activate:held",
		"trigger:down",
		"deactivate:held",
		"reset",
		"activate:held",
		"trigger:down",
		"deactivate:held",
		"activate:held",
		"trigger:down",
		"deactivate:held",
		"trigger:up",
		"activate:held",
		"trigger:down",
		"deactivate:held"
	]);

});

test("switches drag actions with either Ctrl key and tracks movement outside the surface", async({ page }) => {

	await setBindings(page, [
		{ action: "move", kind: "hold", input: PointerButton.MAIN },
		{ action: "resize", kind: "hold", input: PointerButton.MAIN, requires: ["Ctrl"] }
	]);

	await page.mouse.move(40, 40);
	await page.mouse.down();
	await page.keyboard.down("ControlLeft");
	await page.keyboard.down("ControlRight");
	await page.keyboard.up("ControlLeft");
	await page.mouse.move(240, 40);

	expect(await page.evaluate(() => window.inputFixture.movement)).toEqual([200]);
	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"activate:move",
		"deactivate:move",
		"activate:resize"
	]);

	await page.keyboard.up("ControlRight");
	await page.mouse.up();
	await page.mouse.move(40, 40);
	expect(await page.evaluate(() => window.inputFixture.movement)).toEqual([200]);

	await page.keyboard.down("ControlRight");
	await page.mouse.click(40, 40);
	await page.keyboard.up("ControlRight");

	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"activate:move",
		"deactivate:move",
		"activate:resize",
		"deactivate:resize",
		"activate:move",
		"deactivate:move",
		"activate:resize",
		"deactivate:resize"
	]);

});

test("consumes only a fresh shortcut press with its modifier held", async({ page }) => {

	await setBindings(page, [
		{ action: "save", kind: "press", input: "KeyS", requires: ["Ctrl"] }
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
		{ action: "zoom", kind: "wheel", rotation: WheelRotation.NEGATIVE_Y },
		{ action: "horizontal", kind: "wheel", rotation: WheelRotation.POSITIVE_X }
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
		{ action: "single", kind: "click" },
		{ action: "double", kind: "click", count: 2 }
	]);

	await page.locator("#surface").dblclick();

	expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["trigger:single", "trigger:double"]);

});

test.describe("touch", () => {

	test.use({ hasTouch: true });

	test("recognizes single and double taps without triggering a mouse click action", async({ page }) => {

		await setBindings(page, [
			{ action: "tap", kind: "tap" },
			{ action: "double-tap", kind: "tap", count: 2 },
			{ action: "mouse-click", kind: "click" }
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
			{ action: "tap", kind: "tap" },
			{ action: "pair", kind: "tap", pointers: 2 }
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

		await setBindings(page, [{ action: "tap", kind: "tap" }]);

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
