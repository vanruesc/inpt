import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InputSettings, PointerButton } from "inpt";
import { createInputManager, record, send } from "../../support/inputEvents.ts";

describe("InputSettings", () => {

	it("round-trips device settings and preserves current and default binding order", () => {

		const settings = new InputSettings();

		settings.bindings.setDefault([
			{ action: "default-first", kind: "hold", input: "KeyA" },
			{ action: "default-second", kind: "hold", input: "KeyA" },
			{ action: "rotate", kind: "rotate", minPointers: 4, maxPointers: 5, requires: ["Shift"] }
		]);

		settings.bindings.set([
			{ action: "current-first", kind: "hold", input: "KeyA" },
			{ action: "current-second", kind: "hold", input: "KeyA" },
			{ action: "chord", kind: "hold", input: "KeyR", requires: ["Ctrl"], priority: 2 },
			{ action: "hold", kind: "orderedHold", inputs: ["KeyC", "KeyX"] },
			{ action: "pinch", kind: "pinch", maxPointers: 2, requires: ["Ctrl"] },
			{ action: "save", kind: "press", input: "KeyS", requires: ["Ctrl"] },
			{ action: "confirm", kind: "release", input: "Enter" },
			{ action: "repeat", kind: "sequence", inputs: ["KeyG", "KeyG"], maxGap: 800 },
			{ action: "zoom", kind: "wheel", rotation: "up" },
			{ action: "look", kind: "analog", input: "p1:RightStick", requires: ["p1:RightShoulder"] },
			{ action: "select", kind: "click", exclusive: true },
			{ action: "open", kind: "tap", pointers: 3, count: 2 }
		]);

		settings.pointer.sensitivityX = 0.8;
		settings.pointer.sensitivityY = 1.2;
		settings.pointer.tapMaxDistance = 12;
		settings.pointer.setLockBehavior(PointerButton.MAIN, "lock-hold");
		settings.gamepad.pollingRateHz = 120;
		settings.gamepad.stickDeadZone = 0.25;
		settings.gamepad.triggerDeadZone = 0.1;
		settings.bindings.defineContext("vehicle", [{ action: "accelerate", kind: "hold", input: "KeyW" }]);

		const json = JSON.stringify(settings);
		const loaded = new InputSettings();
		const manager = createInputManager({ settings: loaded });
		const events: string[] = [];

		manager.addEventListener("activate", ({ action }) => events.push(action));
		manager.addEventListener("reset", () => events.push("reset"));

		loaded.fromJSON(json);
		assert.deepEqual(loaded.toJSON(), settings.toJSON());
		assert.equal(loaded.toJSON().version, 1);
		assert.notEqual(loaded.bindings.getContext("vehicle"), settings.bindings.getContext("vehicle"));
		assert.equal(JSON.stringify(loaded.clone()), json);
		const { current, defaults } = loaded.toJSON().bindings;

		assert.deepEqual(current.find(({ action }) => action === "confirm"), {
			action: "confirm",
			kind: "release",
			input: "Enter",
			requires: [],
			priority: 0
		});

		assert.deepEqual(current.find(({ action }) => action === "open"), {
			action: "open",
			kind: "tap",
			pointers: 3,
			count: 2,
			exclusive: false,
			requires: [],
			priority: 0
		});

		assert.deepEqual(current.find(({ action }) => action === "pinch"), {
			action: "pinch",
			kind: "pinch",
			minPointers: 2,
			maxPointers: 2,
			requires: ["Ctrl"],
			priority: 0
		});

		assert.deepEqual(current.find(({ action }) => action === "look"), {
			action: "look",
			kind: "analog",
			input: "p1:RightStick",
			requires: ["p1:RightShoulder"],
			priority: 0
		});

		assert.deepEqual(defaults.find(({ action }) => action === "rotate"), {
			action: "rotate",
			kind: "rotate",
			minPointers: 4,
			maxPointers: 5,
			requires: ["Shift"],
			priority: 0
		});

		send(manager, "keydown", { code: "KeyA" });
		loaded.bindings.applyDefault();
		send(manager, "keyup", { code: "KeyA" });
		send(manager, "keydown", { code: "KeyA" });

		assert.deepEqual(events, ["reset", "current-first", "reset", "default-first"]);

	});

	it("publishes one complete settings change and resets held controls for each bulk edit", () => {

		const input = { kind: "hold", input: "KeyA" } as const;
		const source = new InputSettings();

		source.pointer.sensitivityX = 2;
		source.gamepad.pollingRateHz = 120;
		source.bindings.bind({ action: "new", ...input });

		for(const method of ["copy", "fromJSON"] as const) {

			const manager = createInputManager();
			const settings = manager.settings;

			settings.bindings.bind({ action: "old", ...input });

			const snapshots: [number, number, string][] = [];
			const events = record(manager);
			send(manager, "keydown", { code: "KeyA" });

			settings.addEventListener("change", () => {

				snapshots.push([
					settings.pointer.sensitivityX,
					settings.gamepad.pollingRateHz,
					settings.bindings.toJSON().current[0].action
				]);

			});

			if(method === "copy") {

				settings.copy(source);

			} else {

				settings.fromJSON(source.toJSON());

			}

			assert.deepEqual(snapshots, [[2, 120, "new"]]);
			assert.deepEqual(events, ["activate:old", "deactivate:old", "reset"]);
			send(manager, "keyup", { code: "KeyA" });
			send(manager, "keydown", { code: "KeyA" });
			assert.equal(events.at(-1), "activate:new");

		}

	});

	it("rejects invalid tap counts and held gesture pointer bounds", () => {

		const { bindings } = new InputSettings();
		assert.throws(() => bindings.bind({ action: "zoom", kind: "pinch", minPointers: 1 }), RangeError);
		assert.throws(() => bindings.bind({ action: "rotate", kind: "rotate", minPointers: 2 }), RangeError);
		assert.throws(() => bindings.bind({ action: "rotate", kind: "rotate", minPointers: 3.5 }), RangeError);
		assert.throws(() => bindings.bind({ action: "zoom", kind: "pinch", maxPointers: 1 }), RangeError);

		const invalidBounds = { action: "rotate", kind: "rotate", minPointers: 4, maxPointers: 3 } as const;
		assert.throws(() => bindings.bind(invalidBounds), RangeError);
		assert.throws(() => bindings.bind({ action: "rotate", kind: "rotate", maxPointers: 3.5 }), RangeError);

		for(const pointers of [0, -1, 1.5, Infinity, NaN]) {

			assert.throws(() => bindings.bind({ action: "tap", kind: "tap", pointers }), RangeError);

		}

	});

	it("rejects invalid settings before applying any changes", () => {

		const settings = new InputSettings();
		settings.bindings.bind({ action: "current", kind: "hold", input: "KeyA" });
		const json = JSON.stringify(settings);

		assert.throws(() => settings.fromJSON("{\"version\":2}"), RangeError);
		const data = settings.toJSON();
		const { pollingRateHz, stickDeadZone, triggerDeadZone } = data.gamepad;

		const gamepads = [
			{ ...data.gamepad, pollingRateHz: -1 },
			{ ...data.gamepad, stickDeadZone: -0.1 },
			{ ...data.gamepad, triggerDeadZone: 1 },
			{ pollingRateHz, stickDeadZone },
			{ pollingRateHz, triggerDeadZone }
		];

		for(const gamepad of gamepads) {

			assert.throws(() => settings.fromJSON(JSON.stringify({ ...data, gamepad })), RangeError);

		}

		for(const input of [":LeftStick", "p1:South", "p1:LeftStick:extra"]) {

			const bindings = { ...data.bindings, current: [{ action: "look", kind: "analog", input }] };
			assert.throws(() => settings.fromJSON(JSON.stringify({ ...data, bindings })), TypeError);

		}

		assert.equal(JSON.stringify(settings), json);

	});

});
