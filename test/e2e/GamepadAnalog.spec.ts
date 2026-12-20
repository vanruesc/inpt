import { expect, test } from "./inputManagerFixture.ts";

test("reports signed sticks and trigger travel after dead zones, alongside digital presses", async({ page }) => {

	const result = await page.evaluate(() => {

		const { GamepadButton, GamepadSource, InputManager, MockGamepads, pollGamepad, record } = window.inputFixture;
		const source = new GamepadSource();
		const manager = new InputManager({ sources: [source] });
		manager.settings.gamepad.pollingRateHz = 0;
		manager.settings.gamepad.stickDeadZone = 0.5;
		manager.settings.gamepad.triggerDeadZone = 0.25;
		manager.settings.bindings.set([
			{ kind: "analog", action: "move", input: "gamepad:LeftStick" },
			{ kind: "analog", action: "look", input: "gamepad:RightStick" },
			{ kind: "analog", action: "brake", input: "gamepad:LeftTrigger" },
			{ kind: "analog", action: "accelerate", input: "gamepad:RightTrigger" },
			{ kind: "press", action: "boost", input: "gamepad:LeftTrigger" },
			{ kind: "release", action: "end-boost", input: "gamepad:LeftTrigger" }
		]);

		const events = record(manager);
		manager.addEventListener("analog", ({ input, action, value }) => {

			events.push(`${input}/${action}:${JSON.stringify(value)}`);

		});

		const gamepads = new MockGamepads();
		gamepads.connect(0);
		gamepads.setAxes(0, 0.25, 0.25, 0, 0);
		gamepads.setButtonValue(0, GamepadButton.LEFT_TRIGGER, 0.25);
		const insideDeadZones = pollGamepad(source, events);

		// Each component is below the threshold, while their combined magnitude is above it.
		gamepads.setAxes(0, 0.375, 0.5, 0, 0);
		const diagonal = pollGamepad(source, events);

		gamepads.setAxes(0, -0.75, 0, 0, -0.75);
		gamepads.setButtonValue(0, GamepadButton.LEFT_TRIGGER, 0.625);
		gamepads.setButtonValue(0, GamepadButton.RIGHT_TRIGGER, 0.4375);
		const partial = pollGamepad(source, events);
		const held = pollGamepad(source, events);

		gamepads.setPressed(0, GamepadButton.LEFT_TRIGGER);
		gamepads.setButtonValue(0, GamepadButton.RIGHT_TRIGGER, 0.4375);
		const pressed = pollGamepad(source, events);

		gamepads.setAxes(0, 0, 0, 0, 0);
		gamepads.setPressed(0);
		const released = pollGamepad(source, events);
		return { insideDeadZones, diagonal, partial, held, pressed, released };

	});

	expect(result).toEqual({
		insideDeadZones: [],
		diagonal: [expect.stringMatching(/^gamepad:LeftStick\/move:/)],
		partial: [
			"gamepad:LeftStick/move:{\"x\":-0.5,\"y\":0}",
			"gamepad:RightStick/look:{\"x\":0,\"y\":-0.5}",
			"gamepad:LeftTrigger/brake:0.5",
			"gamepad:RightTrigger/accelerate:0.25"
		],
		held: [],
		pressed: ["trigger:boost", "gamepad:LeftTrigger/brake:1"],
		released: [
			"trigger:end-boost",
			"gamepad:LeftStick/move:{\"x\":0,\"y\":0}",
			"gamepad:RightStick/look:{\"x\":0,\"y\":0}",
			"gamepad:LeftTrigger/brake:0",
			"gamepad:RightTrigger/accelerate:0"
		]
	});

});

test("clears the previous analog action as held requirements or modal contexts change", async({ page }) => {

	const results = await page.evaluate(() => {

		const { GamepadButton, GamepadSource, InputManager, MockGamepads, pollGamepad } = window.inputFixture;
		const source = new GamepadSource();
		const manager = new InputManager({ sources: [source] });
		manager.settings.gamepad.pollingRateHz = 0;
		manager.settings.bindings.set([
			{ kind: "analog", action: "walk", input: "gamepad:LeftStick" },
			{ kind: "analog", action: "run", input: "gamepad:LeftStick", requires: ["gamepad:South"] },
			{ kind: "press", action: "pause", input: "gamepad:Start" }
		]);

		manager.settings.bindings.defineContext("pause", [
			{ kind: "analog", action: "navigate", input: "gamepad:LeftStick" }
		], { mode: "modal" });

		manager.addEventListener("trigger", ({ action }) => manager.pushContext(action));

		const events: string[] = [];
		manager.addEventListener("analog", ({ action, value }) => {

			if(typeof value !== "number") {

				events.push(`${action}:${value.x}`);

			}

		});

		const gamepads = new MockGamepads();
		gamepads.connect(0);
		gamepads.setAxes(0, 1, 0, 0, 0);
		const walking = pollGamepad(source, events);
		gamepads.setPressed(0, GamepadButton.SOUTH);
		const running = pollGamepad(source, events);
		gamepads.setPressed(0, GamepadButton.SOUTH, GamepadButton.START);
		const paused = pollGamepad(source, events);
		const held = pollGamepad(source, events);

		manager.popContext("pause");
		const resumed = pollGamepad(source, events);
		gamepads.setPressed(0);
		const slowed = pollGamepad(source, events);
		return { walking, running, paused, held, resumed, slowed };

	});

	expect(results).toEqual({
		walking: ["walk:1"],
		running: ["walk:0", "run:1"],
		paused: ["run:0", "navigate:1"],
		held: [],
		resumed: ["navigate:0", "run:1"],
		slowed: ["run:0", "walk:1"]
	});

});

test("clears only the affected player and rearms analog controls individually after hiding", async({ page }) => {

	const results = await page.evaluate(() => {

		const { GamepadSource, InputManager, MockGamepads, pollGamepads, setPageHidden } = window.inputFixture;
		const p1 = new GamepadSource({ index: 0, namespace: "p1" });
		const p2 = new GamepadSource({ index: 1, namespace: "p2" });
		const sources = [p1, p2];
		const manager = new InputManager({ sources });
		manager.settings.gamepad.pollingRateHz = 0;
		manager.settings.gamepad.stickDeadZone = 0.15;
		manager.settings.bindings.set([
			{ kind: "analog", action: "p1-move", input: "p1:LeftStick" },
			{ kind: "analog", action: "p2-move", input: "p2:LeftStick" }
		]);

		const events: string[] = [];
		manager.addEventListener("analog", ({ action, value }) => {

			if(typeof value !== "number") {

				events.push(`${action}:${value.x}`);

			}

		});

		const gamepads = new MockGamepads();
		gamepads.connect(0);
		gamepads.connect(1);
		gamepads.setAxes(0, 1);
		gamepads.setAxes(1, -1);
		const initial = pollGamepads(sources, events);
		setPageHidden(true);
		const hidden = events.splice(0);
		setPageHidden(false);
		gamepads.setAxes(1, 0.1);
		const resumed = pollGamepads(sources, events);
		gamepads.setAxes(1, -1);
		const p2Rearmed = pollGamepads(sources, events);
		gamepads.setAxes(0, 0.1);
		pollGamepads(sources, events);
		gamepads.setAxes(0, 1);
		const p1Rearmed = pollGamepads(sources, events);
		gamepads.disconnect(0);
		const disconnected = events.splice(0);
		const afterDisconnect = pollGamepads(sources, events);
		manager.enabled = false;
		return { initial, hidden, resumed, p2Rearmed, p1Rearmed, disconnected, afterDisconnect, disabled: events };

	});

	expect(results).toEqual({
		initial: ["p1-move:1", "p2-move:-1"],
		hidden: ["p1-move:0", "p2-move:0"],
		resumed: [],
		p2Rearmed: ["p2-move:-1"],
		p1Rearmed: ["p1-move:1"],
		disconnected: ["p1-move:0"],
		afterDisconnect: [],
		disabled: ["p2-move:0"]
	});

});
