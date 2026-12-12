import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import type { Binding } from "inpt";
import { PointerButton } from "inpt";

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

	const events = await page.evaluate(() => {

		const { GamepadSource, InputManager, record } = window.inputFixture;
		const gamepad = new GamepadSource();

		const manager = new InputManager({ sources: [gamepad] });
		manager.settings.bindings.set([
			{ action: "held", kind: "hold", input: "gamepad:South" },
			{ action: "down", kind: "press", input: "gamepad:South" },
			{ action: "up", kind: "release", input: "gamepad:South" }
		]);

		const events = record(manager);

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
		manager.enabled = false;
		manager.enabled = true;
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

test("shares one gamepad snapshot per tick and keeps players independent", async({ page }) => {

	const result = await page.evaluate(() => {

		const { GamepadSource, InputManager, record } = window.inputFixture;
		const p1 = new GamepadSource({ index: 2, namespace: "p1" });
		const p2 = new GamepadSource({ index: 0, namespace: "p2" });
		const players = [p1, p2];

		const manager = new InputManager({ sources: players });
		manager.settings.bindings.set([
			{ action: "p1-jump", kind: "hold", input: "p1:South" },
			{ action: "p2-jump", kind: "hold", input: "p2:South" },
			{ action: "p1-jump-up", kind: "release", input: "p1:South" },
			{ action: "p2-jump-up", kind: "release", input: "p2:South" }
		]);

		const events = record(manager);

		/**
		 * Creates a standard gamepad sample. Both controllers report the same model ID.
		 */

		const pad = (index: number, pressed: boolean) => ({
			index,
			id: "Test controller",
			mapping: "standard",
			connected: true,
			buttons: [{ pressed }]
		});

		const pads: (ReturnType<typeof pad> | null)[] = [pad(0, true), null, pad(2, true)];
		let reads = 0;
		Object.defineProperty(navigator, "getGamepads", { value: () => {

			++reads;
			return pads;

		} });

		const eventsByTick: string[][] = [];
		const readsByTick: number[] = [];

		/**
		 * Runs one input tick and captures its action transitions and browser reads.
		 */

		const tick = () => {

			const previousReads = reads;
			GamepadSource.updateAll(players, eventsByTick.length);
			eventsByTick.push(events.splice(0));
			readsByTick.push(reads - previousReads);

		};

		tick();
		pads[2] = pad(2, false);
		tick();
		pads[0] = pad(0, false);
		tick();

		pads[0] = pad(0, true);
		pads[2] = pad(2, true);
		tick();
		pads[2] = null;
		tick();
		pads[2] = pad(2, true);
		tick();
		const indicesBeforeReassignment = [p1.index, p2.index];
		p1.assign(2);
		tick();
		const indicesAfterReassignment = [p1.index, p2.index];

		// Reuse the slot between ticks with a replacement that reports the same ID.
		window.dispatchEvent(Object.assign(new Event("gamepaddisconnected"), { gamepad: pads[2] }));
		const disconnectEvents = events.splice(0);
		pads[2] = pad(2, true);
		tick();
		pads[0] = pad(0, false);
		tick();
		const finalIndices = [p1.index, p2.index];

		return {
			eventsByTick,
			readsByTick,
			indicesBeforeReassignment,
			indicesAfterReassignment,
			disconnectEvents,
			finalIndices
		};

	});

	expect(result.readsByTick).toEqual(Array<number>(9).fill(1));
	expect(result.eventsByTick).toEqual([
		["activate:p1-jump", "activate:p2-jump"],
		["deactivate:p1-jump", "trigger:p1-jump-up"],
		["deactivate:p2-jump", "trigger:p2-jump-up"],
		["activate:p1-jump", "activate:p2-jump"],
		["deactivate:p1-jump"],
		[],
		["activate:p1-jump"],
		[],
		["deactivate:p2-jump", "trigger:p2-jump-up"]
	]);
	expect(result.indicesBeforeReassignment).toEqual([null, 0]);
	expect(result.indicesAfterReassignment).toEqual([2, 0]);
	expect(result.disconnectEvents).toEqual(["deactivate:p1-jump"]);
	expect(result.finalIndices).toEqual([null, 0]);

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

test("matches both wheel axes and consumes the event when either matches", async({ page }) => {

	await setBindings(page, [
		{ action: "zoom", kind: "wheel", rotation: "up" },
		{ action: "horizontal", kind: "wheel", rotation: "right" }
	]);

	await page.mouse.move(40, 40);
	await page.mouse.wheel(0, -10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true]);

	await page.mouse.wheel(20, 10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true, true]);

	await page.mouse.wheel(20, -10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true, true, true]);

	await page.mouse.wheel(-20, 10);
	await expect.poll(() => page.evaluate(() => window.inputFixture.wheelPrevented)).toEqual([true, true, true, false]);
	expect(await page.evaluate(() => window.inputFixture.events)).toEqual([
		"trigger:zoom",
		"trigger:horizontal",
		"trigger:zoom",
		"trigger:horizontal"
	]);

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
