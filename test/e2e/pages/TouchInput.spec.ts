import { expect, setBindings, test } from "./inputManagerFixture.ts";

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

test("reports clockwise rotation from two touch contacts by default", async({ page, context }) => {

	await setBindings(page, [{ action: "turn", kind: "rotate" }]);
	const angles = await page.evaluateHandle(() => {

		const rotations: number[] = [];
		window.inputFixture.manager.addEventListener("rotate", ({ rotation }) => rotations.push(rotation));
		return rotations;

	});

	const session = await context.newCDPSession(page);
	const first = { id: 1, x: 40, y: 40 };
	await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [first, { id: 2, x: 80, y: 40 }] });
	await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [first, { id: 2, x: 40, y: 80 }] });
	await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

	const rotations = await angles.jsonValue();
	expect(rotations).toHaveLength(1);
	expect(rotations[0]).toBeCloseTo(Math.PI / 2);
	expect(await page.evaluate(() => window.inputFixture.events)).toEqual(["activate:turn", "deactivate:turn"]);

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
