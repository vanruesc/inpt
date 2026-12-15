import { expect, test } from "./inputManagerFixture.ts";

for(const change of ["context switch", "base binding edit"] as const) {

	test(`rearms buttons after a ${change} in a shared gamepad sample`, async({ page }) => {

		const ticks = await page.evaluate(change => {

			const { GamepadSource, InputManager, record } = window.inputFixture;

			const p1 = new GamepadSource({ index: 0, namespace: "p1" });
			const p2 = new GamepadSource({ index: 1, namespace: "p2" });
			const p3 = new GamepadSource({ index: 2, namespace: "p3" });

			const manager = new InputManager({ sources: [p1, p2] });
			const other = new InputManager({ sources: [p3] });
			manager.settings.gamepad.pollingRateHz = 0;
			other.settings.gamepad.pollingRateHz = 0;
			manager.settings.bindings.bind({ action: "pause", kind: "press", input: "p1:South" });
			other.settings.bindings.bind({ action: "other", kind: "press", input: "p3:South" });

			const events = record(manager);
			const otherEvents = record(other);
			const bindings = [
				{ action: "back", kind: "press", input: "p1:East" },
				{ action: "select-held", kind: "hold", input: "p2:South" },
				{ action: "select", kind: "press", input: "p2:South" }
			] as const;

			manager.settings.bindings.defineContext("pause", bindings, { mode: "modal" });

			manager.addEventListener("trigger", ({ action }) => {

				if(action === "pause") {

					if(change === "context switch") {

						manager.pushContext("pause");

					} else {

						manager.settings.bindings.set(bindings);

					}

				}

			});

			const pads = [[true, true], [true], [true]].map((buttons, index) => ({
				index,
				id: String(index),
				mapping: "standard",
				connected: true,
				buttons: buttons.map(pressed => ({ pressed }))
			}));

			Object.defineProperty(navigator, "getGamepads", { value: () => pads });

			const tick = () => {

				GamepadSource.updateAll([p1, p2, p3]);
				return { actions: events.splice(0), otherActions: otherEvents.splice(0) };

			};

			const initial = tick();
			const held = tick();
			pads[0].buttons[1].pressed = false;
			pads[1].buttons[0].pressed = false;
			const released = tick();
			pads[0].buttons[1].pressed = true;
			pads[1].buttons[0].pressed = true;
			const rearmed = tick();

			return { initial, held, released, rearmed };

		}, change);

		const switchedContext = change === "context switch";
		expect(ticks).toEqual({
			initial: {
				actions: switchedContext ? ["trigger:pause"] : ["trigger:pause", "reset"],
				otherActions: ["trigger:other"]
			},
			held: { actions: switchedContext ? ["activate:select-held"] : [], otherActions: [] },
			released: { actions: switchedContext ? ["deactivate:select-held"] : [], otherActions: [] },
			rearmed: { actions: ["trigger:back", "activate:select-held", "trigger:select"], otherActions: [] }
		});

	});

}

test("switches between gameplay and menu holds without rearming gamepad buttons", async({ page }) => {

	const ticks = await page.evaluate(() => {

		const { GamepadSource, InputManager, record } = window.inputFixture;
		const gamepad = new GamepadSource({ index: 0 });
		const manager = new InputManager({ sources: [gamepad] });
		manager.settings.gamepad.pollingRateHz = 0;
		manager.settings.bindings.set([
			{ action: "walk", kind: "hold", input: "gamepad:DPadDown" },
			{ action: "pause", kind: "press", input: "gamepad:Start" }
		]);

		manager.settings.bindings.defineContext("pause", [
			{ action: "navigate", kind: "hold", input: "gamepad:DPadDown" },
			{ action: "step", kind: "press", input: "gamepad:DPadDown" },
			{ action: "right", kind: "hold", input: "gamepad:DPadRight" },
			{ action: "confirm-direction", kind: "press", input: "gamepad:West", requires: ["gamepad:DPadDown"] },
			{ action: "resume", kind: "press", input: "gamepad:South" }
		], { mode: "modal" });

		const events = record(manager);

		manager.addEventListener("trigger", ({ action }) => {

			if(action === "pause") {

				manager.pushContext("pause");

			} else if(action === "resume") {

				manager.popContext("pause");

			}

		});

		const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
		const south = buttons[0];
		const west = buttons[2];
		const start = buttons[9];
		const down = buttons[13];
		const right = buttons[15];

		Object.defineProperty(navigator, "getGamepads", {
			value: () => [{ index: 0, id: "test", mapping: "standard", connected: true, buttons }]
		});

		const tick = (...pressed: { pressed: boolean }[]) => {

			for(const button of buttons) {

				button.pressed = pressed.includes(button);

			}

			gamepad.update();
			return events.splice(0);

		};

		return {
			walking: tick(down),
			openingWithHold: tick(start, down),
			closingWithHold: tick(south, down),
			releasing: tick(),
			openingWithNewPresses: tick(start, down, right),
			checkingDeferredHolds: tick(west, down),
			stillHeld: tick(down),
			closingAfterHold: tick(south, down)
		};

	});

	expect(ticks).toEqual({
		walking: ["activate:walk"],
		openingWithHold: ["trigger:pause", "deactivate:walk", "activate:navigate"],
		closingWithHold: ["trigger:resume", "deactivate:navigate", "activate:walk"],
		releasing: ["deactivate:walk"],
		openingWithNewPresses: ["trigger:pause"],
		checkingDeferredHolds: ["activate:navigate", "trigger:confirm-direction"],
		stillHeld: [],
		closingAfterHold: ["trigger:resume", "deactivate:navigate", "activate:walk"]
	});

});

test("shares automatic polling and follows the manager lifecycle and rate", async({ page }) => {

	const time = Date.UTC(2026, 0, 1);
	await page.clock.install({ time });
	await page.clock.pauseAt(time + 60_000);

	const input = await page.evaluateHandle(() => {

		const { GamepadSource, InputManager, record } = window.inputFixture;
		const p1 = new GamepadSource({ index: 0, namespace: "p1" });
		const p2 = new GamepadSource({ index: 1, namespace: "p2" });
		const pads = [0, 1].map(index => ({
			index,
			id: String(index),
			mapping: "standard",
			connected: true,
			buttons: [{ pressed: true }]
		}));

		const observations = { reads: 0 };
		Object.defineProperty(navigator, "getGamepads", {
			value: () => {

				++observations.reads;
				return pads;

			}
		});

		const manager = new InputManager({ sources: [p1, p2] });
		manager.settings.bindings.set([
			{ action: "p1-jump", kind: "hold", input: "p1:South" },
			{ action: "p2-jump", kind: "hold", input: "p2:South" }
		]);

		return { manager, observations, events: record(manager) };

	});

	const advance = async(milliseconds: number, reads: number): Promise<void> => {

		await page.clock.runFor(milliseconds);
		expect(await input.evaluate(({ observations }) => observations.reads)).toBe(reads);

	};

	const setHidden = async(hidden: boolean): Promise<void> => {

		await page.evaluate(hidden => {

			Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
			document.dispatchEvent(new Event("visibilitychange"));

		}, hidden);

	};

	await advance(20, 1);
	await input.evaluate(({ manager }) => { manager.settings.gamepad.pollingRateHz = 20; });
	await advance(49, 1);
	await advance(1, 2);
	expect(await input.evaluate(({ events }) => events)).toEqual(["activate:p1-jump", "activate:p2-jump"]);

	await setHidden(true);
	await advance(100, 2);
	await setHidden(false);
	await advance(50, 3);

	await input.evaluate(({ manager }) => { manager.settings.gamepad.pollingRateHz = 0; });
	await advance(100, 3);
	await input.evaluate(({ manager }) => { manager.settings.gamepad.pollingRateHz = 20; });
	await advance(50, 4);

	await input.evaluate(({ manager }) => { manager.enabled = false; });
	await advance(100, 4);
	await input.evaluate(({ manager }) => { manager.enabled = true; });
	await advance(50, 5);
	await input.evaluate(({ manager }) => manager.dispose());
	await advance(100, 5);

});

test("polls one standard gamepad, rearms after reset, and clears disconnected buttons", async({ page }) => {

	const events = await page.evaluate(() => {

		const { GamepadSource, InputManager, record } = window.inputFixture;
		const gamepad = new GamepadSource();

		const manager = new InputManager({ sources: [gamepad] });
		manager.settings.gamepad.pollingRateHz = 0;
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

test("pauses gamepad input while hidden and requires fresh presses on return", async({ page }) => {

	const result = await page.evaluate(() => {

		const { GamepadSource, InputManager, record } = window.inputFixture;
		const gamepad = new GamepadSource({ index: 0 });
		const manager = new InputManager({ sources: [gamepad] });
		manager.settings.gamepad.pollingRateHz = 0;
		manager.settings.bindings.set([
			{ action: "move", kind: "hold", input: "gamepad:South" },
			{ action: "stop", kind: "release", input: "gamepad:South" },
			{ action: "jump", kind: "press", input: "gamepad:East" }
		]);

		const events = record(manager);
		const buttons = [{ pressed: true }, { pressed: false }];
		const pad = { index: 0, id: "Test", mapping: "standard", connected: true, buttons };

		let reads = 0;
		Object.defineProperty(navigator, "getGamepads", {
			value: () => {

				++reads;
				return [pad];

			}
		});

		/**
		 * Simulates the page visibility transition in the test document.
		 *
		 * @param hidden - Whether the page is hidden.
		 */

		function setHidden(hidden: boolean): void {

			Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
			document.dispatchEvent(new Event("visibilitychange"));

		}

		gamepad.update(0);
		setHidden(true);
		const onHide = events.splice(0);

		// The app skips all hidden ticks. East is already down when it resumes polling.
		buttons[1].pressed = true;
		setHidden(false);
		GamepadSource.updateAll([gamepad], 1);
		gamepad.update(2);
		buttons[0].pressed = false;
		buttons[1].pressed = false;
		gamepad.update(3);
		const onResume = events.splice(0);

		buttons[0].pressed = true;
		buttons[1].pressed = true;
		gamepad.update(4);
		const onPress = events.splice(0);

		setHidden(true);
		const readsBefore = reads;
		gamepad.update(5);
		GamepadSource.updateAll([gamepad], 6);
		window.dispatchEvent(Object.assign(new Event("gamepaddisconnected"), { gamepad: pad }));

		return { onHide, onResume, onPress, hiddenReads: reads - readsBefore, index: gamepad.index };

	});

	expect(result).toEqual({
		onHide: ["activate:move", "deactivate:move", "reset"],
		onResume: [],
		onPress: ["activate:move", "trigger:jump"],
		hiddenReads: 0,
		index: null
	});

});

test("shares one gamepad snapshot per tick and keeps players independent", async({ page }) => {

	const result = await page.evaluate(() => {

		const { GamepadSource, InputManager, record } = window.inputFixture;
		const p1 = new GamepadSource({ index: 2, namespace: "p1" });
		const p2 = new GamepadSource({ index: 0, namespace: "p2" });
		const players = [p1, p2];

		const manager = new InputManager({ sources: players });
		manager.settings.gamepad.pollingRateHz = 0;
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

		pads[0] = pad(0, true);
		tick();
		manager.dispose();
		const readsBeforeDisposeCheck = reads;
		p2.update();
		window.dispatchEvent(Object.assign(new Event("gamepaddisconnected"), { gamepad: pads[0] }));

		return {
			eventsByTick,
			readsByTick,
			indicesBeforeReassignment,
			indicesAfterReassignment,
			disconnectEvents,
			finalIndices,
			disposeEvents: events,
			readsAfterDispose: reads - readsBeforeDisposeCheck,
			indexAfterDispose: p2.index
		};

	});

	expect(result.readsByTick).toEqual(Array<number>(10).fill(1));

	expect(result.eventsByTick).toEqual([
		["activate:p1-jump", "activate:p2-jump"],
		["deactivate:p1-jump", "trigger:p1-jump-up"],
		["deactivate:p2-jump", "trigger:p2-jump-up"],
		["activate:p1-jump", "activate:p2-jump"],
		["deactivate:p1-jump"],
		[],
		["activate:p1-jump"],
		[],
		["deactivate:p2-jump", "trigger:p2-jump-up"],
		["activate:p2-jump"]
	]);

	expect(result.indicesBeforeReassignment).toEqual([null, 0]);
	expect(result.indicesAfterReassignment).toEqual([2, 0]);
	expect(result.disconnectEvents).toEqual(["deactivate:p1-jump"]);
	expect(result.finalIndices).toEqual([null, 0]);
	expect(result.disposeEvents).toEqual(["deactivate:p2-jump", "reset"]);
	expect(result.readsAfterDispose).toBe(0);
	expect(result.indexAfterDispose).toBe(0);

});
