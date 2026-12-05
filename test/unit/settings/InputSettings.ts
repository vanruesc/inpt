import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InputManager, InputSettings, PointerButton, WheelRotation } from "inpt";

describe("InputSettings", () => {

	it("round-trips pointer settings and preserves current and default binding order", () => {

		const settings = new InputSettings();
		const input = { type: "input", input: "KeyA" } as const;

		settings.bindings
			.bind(input, "default-first")
			.bind(input, "default-second")
			.bind({ type: "rotate", pointers: 4, maxPointers: 5, requires: ["Shift"] }, "rotate")
			.useCurrentBindingsAsDefault();

		settings.bindings.set([
			{ input, action: "current-first" },
			{ input, action: "current-second" },
			{ input: { type: "chord", primary: "KeyR", requires: ["Ctrl"] }, action: "chord", priority: 2 },
			{ input: { type: "hold", inputs: ["KeyC", "KeyX"] }, action: "hold" },
			{ input: { type: "pinch", maxPointers: 2, requires: ["Ctrl"] }, action: "pinch" },
			{ input: { type: "trigger", event: "press", input: "KeyS", requires: ["Ctrl"] }, action: "save" },
			{ input: { type: "trigger", event: "sequence", inputs: ["KeyG", "KeyG"], maxGap: 800 }, action: "repeat" },
			{ input: { type: "trigger", event: "wheel", rotation: WheelRotation.NEGATIVE_Y }, action: "zoom" },
			{ input: { type: "trigger", event: "click", exclusive: true }, action: "select" },
			{ input: { type: "trigger", event: "tap", pointers: 3, count: 2 }, action: "open" }
		]);

		settings.pointer.sensitivityX = 0.8;
		settings.pointer.sensitivityY = 1.2;
		settings.pointer.tapMaxDistance = 12;
		settings.pointer.setLockBehavior(PointerButton.MAIN, "lock-hold");

		const json = JSON.stringify(settings);
		const loaded = new InputSettings();
		const manager = new InputManager({ settings: loaded });
		const events: string[] = [];

		manager.addEventListener("activate", ({ action }) => events.push(action));
		manager.addEventListener("reset", () => events.push("reset"));

		loaded.fromJSON(json);
		assert.deepEqual(loaded.toJSON(), settings.toJSON());
		assert.equal(loaded.toJSON().version, 1);
		assert.equal(JSON.stringify(loaded.clone()), json);
		const { current, defaults } = loaded.toJSON().bindings;
		assert.deepEqual(current.find(({ action }) => action === "open")?.input, {
			type: "trigger", event: "tap", pointers: 3, count: 2, exclusive: false, requires: []
		});
		assert.deepEqual(current.find(({ action }) => action === "pinch")?.input, {
			type: "pinch", pointers: 2, maxPointers: 2, requires: ["Ctrl"]
		});
		assert.deepEqual(defaults.find(({ action }) => action === "rotate")?.input, {
			type: "rotate", pointers: 4, maxPointers: 5, requires: ["Shift"]
		});

		manager.handleEvent(Object.assign(new Event("keydown"), { code: "KeyA" }));
		loaded.bindings.applyDefault();
		manager.handleEvent(Object.assign(new Event("keydown"), { code: "KeyA" }));

		assert.deepEqual(events, ["reset", "current-first", "reset", "default-first"]);

	});

	it("publishes one complete settings change and one reset for each bulk edit", () => {

		const input = { type: "input", input: "KeyA" } as const;
		const source = new InputSettings();

		source.pointer.sensitivityX = 2;
		source.bindings.bind(input, "new");

		for(const method of ["copy", "fromJSON"] as const) {

			const manager = new InputManager();
			const settings = manager.settings;

			settings.bindings.bind(input, "old");

			const snapshots: [number, string][] = [];
			let resets = 0;

			settings.addEventListener("change", () => {

				snapshots.push([settings.pointer.sensitivityX, settings.bindings.toJSON().current[0].action]);

			});

			manager.addEventListener("reset", () => ++resets);

			if(method === "copy") {

				settings.copy(source);

			} else {

				settings.fromJSON(source.toJSON());

			}

			assert.deepEqual(snapshots, [[2, "new"]]);
			assert.equal(resets, 1);

		}

	});

	it("rejects invalid tap counts and held gesture pointer bounds", () => {

		const { bindings } = new InputSettings();
		assert.throws(() => bindings.bind({ type: "pinch", pointers: 1 }, "zoom"), RangeError);
		assert.throws(() => bindings.bind({ type: "rotate", pointers: 2 }, "rotate"), RangeError);
		assert.throws(() => bindings.bind({ type: "rotate", pointers: 3.5 }, "rotate"), RangeError);
		assert.throws(() => bindings.bind({ type: "pinch", maxPointers: 1 }, "zoom"), RangeError);
		assert.throws(() => bindings.bind({ type: "rotate", pointers: 4, maxPointers: 3 }, "rotate"), RangeError);
		assert.throws(() => bindings.bind({ type: "rotate", maxPointers: 3.5 }, "rotate"), RangeError);

		for(const pointers of [0, -1, 1.5, Infinity, NaN]) {

			assert.throws(() => bindings.bind({ type: "trigger", event: "tap", pointers }, "tap"), RangeError);

		}

	});

	it("rejects unknown versions before applying any changes", () => {

		const settings = new InputSettings();
		settings.bindings.bind({ type: "input", input: "KeyA" }, "current");
		const json = JSON.stringify(settings);

		assert.throws(() => settings.fromJSON("{\"version\":2}"), RangeError);
		assert.equal(JSON.stringify(settings), json);

	});

});
