import { expectGamepadReadsAfter } from "../support/gamepadPolling.ts";
import { expect, test } from "./inputManagerFixture.ts";

test("uses a new context for later buttons in the same gamepad sample", async({ page }) => {

	const result = await page.evaluate(() => {

		const { GamepadButton, GamepadSource, InputManager, MockGamepads, pollGamepads, record } = window.inputFixture;
		const firstController = 0;
		const secondController = 1;
		const independentController = 2;

		const p1 = new GamepadSource({ index: firstController, namespace: "p1" });
		const p2 = new GamepadSource({ index: secondController, namespace: "p2" });
		const p3 = new GamepadSource({ index: independentController, namespace: "p3" });
		const sources = [p1, p2, p3];

		const manager = new InputManager({ sources: [p1, p2] });
		const other = new InputManager({ sources: [p3] });
		manager.settings.gamepad.pollingRateHz = 0;
		other.settings.gamepad.pollingRateHz = 0;

		manager.settings.bindings.bind({ action: "pause", kind: "press", input: "p1:South" });
		manager.settings.bindings.defineContext("pause", [
			{ action: "back", kind: "press", input: "p1:East" },
			{ action: "select-held", kind: "hold", input: "p2:South" },
			{ action: "select", kind: "press", input: "p2:South" }
		], { mode: "modal" });

		other.settings.bindings.bind({ action: "other", kind: "press", input: "p3:South" });

		const events = record(manager);
		const otherEvents = record(other);
		manager.addEventListener("trigger", ({ action }) => {

			if(action === "pause") {

				manager.pushContext("pause");

			}

		});

		const gamepads = new MockGamepads();
		gamepads.connect(firstController, { pressed: [GamepadButton.SOUTH, GamepadButton.EAST] });
		gamepads.connect(secondController, { pressed: [GamepadButton.SOUTH] });
		gamepads.connect(independentController, { pressed: [GamepadButton.SOUTH] });

		const initial = pollGamepads(sources, events);
		const otherInitial = otherEvents.splice(0);
		const held = pollGamepads(sources, events);

		gamepads.setPressed(firstController, GamepadButton.SOUTH);
		gamepads.setPressed(secondController);
		const released = pollGamepads(sources, events);

		gamepads.setPressed(firstController, GamepadButton.SOUTH, GamepadButton.EAST);
		gamepads.setPressed(secondController, GamepadButton.SOUTH);
		const pressedAgain = pollGamepads(sources, events);

		return { initial, otherInitial, held, released, pressedAgain, otherEvents };

	});

	expect(result).toEqual({
		initial: ["trigger:pause", "trigger:back", "activate:select-held", "trigger:select"],
		otherInitial: ["trigger:other"],
		held: [],
		released: ["deactivate:select-held"],
		pressedAgain: ["trigger:back", "activate:select-held", "trigger:select"],
		otherEvents: []
	});

});

test("uses edited base bindings for later buttons in the same gamepad sample", async({ page }) => {

	const result = await page.evaluate(() => {

		const { GamepadButton, GamepadSource, InputManager, MockGamepads, pollGamepads, record } = window.inputFixture;
		const firstController = 0;
		const secondController = 1;
		const p1 = new GamepadSource({ index: firstController, namespace: "p1" });
		const p2 = new GamepadSource({ index: secondController, namespace: "p2" });
		const sources = [p1, p2];

		const manager = new InputManager({ sources });
		manager.settings.gamepad.pollingRateHz = 0;
		manager.settings.bindings.bind({ action: "rebind", kind: "press", input: "p1:South" });

		const events = record(manager);
		manager.addEventListener("trigger", ({ action }) => {

			if(action === "rebind") {

				manager.settings.bindings.set([
					{ action: "back", kind: "press", input: "p1:East" },
					{ action: "select-held", kind: "hold", input: "p2:South" },
					{ action: "select", kind: "press", input: "p2:South" }
				]);

			}

		});

		const gamepads = new MockGamepads();
		gamepads.connect(firstController, { pressed: [GamepadButton.SOUTH, GamepadButton.EAST] });
		gamepads.connect(secondController, { pressed: [GamepadButton.SOUTH] });
		const initial = pollGamepads(sources, events);
		const held = pollGamepads(sources, events);

		gamepads.setPressed(firstController, GamepadButton.SOUTH);
		gamepads.setPressed(secondController);
		const released = pollGamepads(sources, events);

		gamepads.setPressed(firstController, GamepadButton.SOUTH, GamepadButton.EAST);
		gamepads.setPressed(secondController, GamepadButton.SOUTH);
		const pressedAgain = pollGamepads(sources, events);

		return { initial, held, released, pressedAgain };

	});

	expect(result).toEqual({
		initial: ["trigger:rebind", "trigger:back", "activate:select-held", "trigger:select"],
		held: [],
		released: ["deactivate:select-held"],
		pressedAgain: ["trigger:back", "activate:select-held", "trigger:select"]
	});

});

test("switches from walking to menu navigation and back while D-pad Down stays pressed", async({ page }) => {

	const ticks = await page.evaluate(() => {

		const { GamepadButton, GamepadSource, InputManager, MockGamepads, pollGamepad, record } = window.inputFixture;
		const controller = 0;
		const gamepad = new GamepadSource({ index: controller });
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

		const gamepads = new MockGamepads();
		gamepads.connect(controller, { pressed: [GamepadButton.D_PAD_DOWN] });
		const walking = pollGamepad(gamepad, events);

		gamepads.setPressed(controller, GamepadButton.START, GamepadButton.D_PAD_DOWN);
		const openingWithHold = pollGamepad(gamepad, events);
		gamepads.setPressed(controller, GamepadButton.SOUTH, GamepadButton.D_PAD_DOWN);
		const closingWithHold = pollGamepad(gamepad, events);
		gamepads.setPressed(controller);
		const releasing = pollGamepad(gamepad, events);

		gamepads.setPressed(controller, GamepadButton.START, GamepadButton.D_PAD_DOWN, GamepadButton.D_PAD_RIGHT);
		const openingWithNewPresses = pollGamepad(gamepad, events);
		gamepads.setPressed(controller, GamepadButton.WEST, GamepadButton.D_PAD_DOWN);
		const confirmingDirection = pollGamepad(gamepad, events);
		gamepads.setPressed(controller, GamepadButton.D_PAD_DOWN);
		const stillHeld = pollGamepad(gamepad, events);
		gamepads.setPressed(controller, GamepadButton.SOUTH, GamepadButton.D_PAD_DOWN);
		const closingAfterHold = pollGamepad(gamepad, events);

		return {
			walking,
			openingWithHold,
			closingWithHold,
			releasing,
			openingWithNewPresses,
			confirmingDirection,
			stillHeld,
			closingAfterHold
		};

	});

	expect(ticks).toEqual({
		walking: ["activate:walk"],
		openingWithHold: ["trigger:pause", "deactivate:walk", "activate:navigate"],
		closingWithHold: ["trigger:resume", "deactivate:navigate", "activate:walk"],
		releasing: ["deactivate:walk"],
		openingWithNewPresses: ["trigger:pause", "activate:navigate", "trigger:step", "activate:right"],
		confirmingDirection: ["deactivate:right", "trigger:confirm-direction"],
		stillHeld: [],
		closingAfterHold: ["trigger:resume", "deactivate:navigate", "activate:walk"]
	});

});

test("shares automatic polling and follows the manager lifecycle and rate", async({ page }) => {

	const time = Date.UTC(2026, 0, 1);
	await page.clock.install({ time });
	await page.clock.pauseAt(time + 60_000);

	const input = await page.evaluateHandle(() => {

		const { GamepadButton, GamepadSource, InputManager, MockGamepads, record } = window.inputFixture;
		const p1 = new GamepadSource({ index: 0, namespace: "p1" });
		const p2 = new GamepadSource({ index: 1, namespace: "p2" });
		const gamepads = new MockGamepads();
		gamepads.connect(0, { pressed: [GamepadButton.SOUTH] });
		gamepads.connect(1, { pressed: [GamepadButton.SOUTH] });

		const manager = new InputManager({ sources: [p1, p2] });
		manager.settings.bindings.set([
			{ action: "p1-jump", kind: "hold", input: "p1:South" },
			{ action: "p2-jump", kind: "hold", input: "p2:South" }
		]);

		return { manager, gamepads, events: record(manager) };

	});

	const gamepads = await input.evaluateHandle(({ gamepads }) => gamepads);
	await expectGamepadReadsAfter(page, gamepads, 20, 1);
	await input.evaluate(({ manager }) => { manager.settings.gamepad.pollingRateHz = 20; });
	await expectGamepadReadsAfter(page, gamepads, 49, 1);
	await expectGamepadReadsAfter(page, gamepads, 1, 2);
	expect(await input.evaluate(({ events }) => events)).toEqual(["activate:p1-jump", "activate:p2-jump"]);

	await page.evaluate(() => window.inputFixture.setPageHidden(true));
	await expectGamepadReadsAfter(page, gamepads, 100, 2);
	await page.evaluate(() => window.inputFixture.setPageHidden(false));
	await expectGamepadReadsAfter(page, gamepads, 50, 3);

	await input.evaluate(({ manager }) => { manager.settings.gamepad.pollingRateHz = 0; });
	await expectGamepadReadsAfter(page, gamepads, 100, 3);
	await input.evaluate(({ manager }) => { manager.settings.gamepad.pollingRateHz = 20; });
	await expectGamepadReadsAfter(page, gamepads, 50, 4);

	await input.evaluate(({ manager }) => { manager.enabled = false; });
	await expectGamepadReadsAfter(page, gamepads, 100, 4);
	await input.evaluate(({ manager }) => { manager.enabled = true; });
	await expectGamepadReadsAfter(page, gamepads, 50, 5);
	await input.evaluate(({ manager }) => manager.dispose());
	await expectGamepadReadsAfter(page, gamepads, 100, 5);

});

test("polls one standard gamepad, rearms after reset, and clears disconnected buttons", async({ page }) => {

	const events = await page.evaluate(() => {

		const { GamepadButton, GamepadSource, InputManager, MockGamepads, record } = window.inputFixture;
		const gamepad = new GamepadSource();

		const manager = new InputManager({ sources: [gamepad] });
		manager.settings.gamepad.pollingRateHz = 0;
		manager.settings.bindings.set([
			{ action: "held", kind: "hold", input: "gamepad:South" },
			{ action: "down", kind: "press", input: "gamepad:South" },
			{ action: "up", kind: "release", input: "gamepad:South" }
		]);

		const events = record(manager);

		const primaryController = 1;
		const fallbackController = 2;
		const gamepads = new MockGamepads();
		gamepads.connect(0, { mapping: "", pressed: [GamepadButton.SOUTH] });
		gamepads.connect(primaryController);
		gamepads.connect(fallbackController, { pressed: [GamepadButton.SOUTH] });

		gamepad.update(0);
		gamepads.setPressed(primaryController, GamepadButton.SOUTH);
		gamepad.update(1);
		gamepad.update(2);
		manager.enabled = false;
		manager.enabled = true;
		gamepad.update(3);
		gamepads.setPressed(primaryController);
		gamepad.update(4);
		gamepads.setPressed(primaryController, GamepadButton.SOUTH);
		gamepad.update(5);

		gamepads.remove(primaryController);
		gamepads.setPressed(fallbackController);
		gamepad.update(6);
		gamepads.setPressed(fallbackController, GamepadButton.SOUTH);
		gamepad.update(7);
		gamepads.setPressed(fallbackController);
		gamepad.update(8);
		gamepads.setPressed(fallbackController, GamepadButton.SOUTH);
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

		const { GamepadButton, GamepadSource, InputManager, MockGamepads, record, setPageHidden } = window.inputFixture;
		const controller = 0;
		const gamepad = new GamepadSource({ index: controller });
		const manager = new InputManager({ sources: [gamepad] });
		manager.settings.gamepad.pollingRateHz = 0;
		manager.settings.bindings.set([
			{ action: "move", kind: "hold", input: "gamepad:South" },
			{ action: "stop", kind: "release", input: "gamepad:South" },
			{ action: "jump", kind: "press", input: "gamepad:East" }
		]);

		const events = record(manager);
		const gamepads = new MockGamepads();
		gamepads.connect(controller, { pressed: [GamepadButton.SOUTH] });

		gamepad.update(0);
		setPageHidden(true);
		const onHide = events.splice(0);

		// The app skips all hidden ticks. East is already down when it resumes polling.
		gamepads.setPressed(controller, GamepadButton.SOUTH, GamepadButton.EAST);
		setPageHidden(false);
		GamepadSource.updateAll([gamepad], 1);
		gamepad.update(2);
		gamepads.setPressed(controller);
		gamepad.update(3);
		const onResume = events.splice(0);

		gamepads.setPressed(controller, GamepadButton.SOUTH, GamepadButton.EAST);
		gamepad.update(4);
		const onPress = events.splice(0);

		setPageHidden(true);
		const readsBefore = gamepads.reads;
		gamepad.update(5);
		GamepadSource.updateAll([gamepad], 6);
		gamepads.disconnect(controller);

		return { onHide, onResume, onPress, hiddenReads: gamepads.reads - readsBefore, index: gamepad.index };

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

		const { GamepadButton, GamepadSource, InputManager, MockGamepads, record, recordGamepadPolls } =
			window.inputFixture;
		const firstController = 2;
		const secondController = 0;
		const p1 = new GamepadSource({ index: firstController, namespace: "p1" });
		const p2 = new GamepadSource({ index: secondController, namespace: "p2" });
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
		const gamepads = new MockGamepads();
		const sameModel = { id: "Test controller", pressed: [GamepadButton.SOUTH] };
		gamepads.connect(firstController, sameModel);
		gamepads.connect(secondController, sameModel);
		const polls = recordGamepadPolls(players, gamepads, events);

		polls.tick();
		gamepads.setPressed(firstController);
		polls.tick();
		gamepads.setPressed(secondController);
		polls.tick();

		gamepads.setPressed(secondController, GamepadButton.SOUTH);
		gamepads.setPressed(firstController, GamepadButton.SOUTH);
		polls.tick();
		gamepads.remove(firstController);
		polls.tick();
		gamepads.connect(firstController, sameModel);
		polls.tick();
		const indicesBeforeReassignment = [p1.index, p2.index];
		p1.assign(firstController);
		polls.tick();
		const indicesAfterReassignment = [p1.index, p2.index];

		// Reuse the slot between ticks with a replacement that reports the same ID.
		gamepads.disconnect(firstController);
		const disconnectEvents = events.splice(0);
		gamepads.connect(firstController, sameModel);
		polls.tick();
		gamepads.setPressed(secondController);
		polls.tick();
		const finalIndices = [p1.index, p2.index];

		gamepads.setPressed(secondController, GamepadButton.SOUTH);
		polls.tick();
		manager.dispose();
		const readsBeforeDisposeCheck = gamepads.reads;
		p2.update();
		gamepads.disconnect(secondController);

		return {
			eventsByTick: polls.eventsByTick,
			readsByTick: polls.readsByTick,
			indicesBeforeReassignment,
			indicesAfterReassignment,
			disconnectEvents,
			finalIndices,
			disposeEvents: events,
			readsAfterDispose: gamepads.reads - readsBeforeDisposeCheck,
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
