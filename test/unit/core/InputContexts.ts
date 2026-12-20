import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { InputContextMode, InputSettings, PointerButton } from "inpt";
import type { Binding } from "inpt";
import { createInputManager, createPointerLockTarget, record, send } from "../../support/inputEvents.ts";

describe("Input contexts", () => {

	it("resolves held actions per primary input and falls through when requirements are missing", () => {

		const manager = createInputManager();

		manager.settings.bindings.set([
			{ action: "walk", kind: "hold", input: "KeyW", priority: 100 },
			{ action: "jump", kind: "hold", input: "Space" }
		]);

		manager.settings.bindings.defineContext("vehicle", [
			{ action: "drive", kind: "hold", input: "KeyW", requires: ["Shift"] },
			{ action: "steer", kind: "press", input: "KeyW" }
		]);

		manager.pushContext("vehicle");
		const events = record(manager);

		send(manager, "keydown", { code: "KeyW" });
		send(manager, "keydown", { code: "Space" });
		send(manager, "keydown", { code: "ShiftLeft" });
		manager.popContext("vehicle");
		send(manager, "keydown", { code: "KeyW", repeat: true });
		send(manager, "keyup", { code: "KeyW" });
		send(manager, "keydown", { code: "KeyW" });
		send(manager, "keyup", { code: "Space" });

		assert.deepEqual(events, [
			"activate:walk",
			"trigger:steer",
			"activate:jump",
			"deactivate:walk",
			"activate:drive",
			"deactivate:drive",
			"activate:walk",
			"deactivate:walk",
			"activate:walk",
			"deactivate:jump"
		]);

	});

	it("keeps walking and pointer lock while equipping and dropping an item", async() => {

		const { document, element } = createPointerLockTarget(() => Promise.resolve());
		const manager = createInputManager({ domElement: element });
		const main = PointerButton.MAIN;
		const secondary = PointerButton.SECONDARY;

		manager.settings.pointer.setLockBehavior(secondary, "lock");
		manager.settings.bindings.set([
			{ action: "walk", kind: "hold", input: "KeyW" },
			{ action: "equip", kind: "press", input: main }
		]);

		manager.settings.bindings.defineContext("item", [
			{ action: "use", kind: "hold", input: main },
			{ action: "drop", kind: "press", input: "KeyQ" }
		]);

		const events = record(manager);

		manager.addEventListener("trigger", ({ action }) => {

			if(action === "equip") {

				manager.pushContext("item");

			} else if(action === "drop") {

				manager.popContext("item");

			}

		});

		send(manager, "keydown", { code: "KeyW" });
		send(manager, "mousedown", { button: secondary });
		document.pointerLockElement = element;
		document.dispatchEvent(new Event("pointerlockchange"));
		await Promise.resolve();

		send(manager, "mousedown", { button: main });
		assert.equal(manager.pointerLocked, true);
		send(manager, "keydown", { code: "KeyQ" });
		assert.equal(manager.pointerLocked, true);
		send(manager, "mouseup", { button: main });
		send(manager, "keyup", { code: "KeyW" });

		assert.deepEqual(events, [
			"activate:walk",
			"trigger:equip",
			"activate:use",
			"trigger:drop",
			"deactivate:use",
			"deactivate:walk"
		]);

	});

	it("discards a press trigger when a held action switches the context", () => {

		const manager = createInputManager();
		manager.settings.bindings.set([
			{ action: "held", kind: "hold", input: "KeyA" },
			{ action: "stale", kind: "press", input: "KeyA" }
		]);

		manager.settings.bindings.defineContext("modal", [], { mode: "modal" });
		const events = record(manager);
		manager.addEventListener("activate", () => manager.pushContext("modal"));

		send(manager, "keydown", { code: "KeyA" });

		assert.deepEqual(events, ["activate:held", "deactivate:held"]);

	});

	it("exposes the latest base bindings when the modal closes", () => {

		const manager = createInputManager();
		const { bindings } = manager.settings;
		bindings.bind({ action: "old", kind: "press", input: "KeyA" });
		const older = bindings.defineContext("older", [{ action: "older", kind: "press", input: "KeyA" }]);

		bindings.defineContext("modal", [{ action: "modal", kind: "press", input: "KeyB" }], {
			mode: InputContextMode.MODAL
		});

		bindings.defineContext("overlay", [{ action: "overlay", kind: "press", input: "KeyC" }]);
		manager.pushContext("older");
		manager.pushContext("modal");
		manager.pushContext("overlay");
		const events = record(manager);
		assert.equal(send(manager, "keydown", { code: "KeyA" }).defaultPrevented, false);
		send(manager, "keydown", { code: "KeyB" });
		send(manager, "keydown", { code: "KeyC" });
		send(manager, "keyup", { code: "KeyC" });

		older.clear();
		assert.equal(manager.popContext("older"), true);
		assert.equal(manager.popContext("older"), false);
		bindings.set([{ action: "new", kind: "press", input: "KeyA" }]);
		assert.equal(manager.popContext("modal"), true);
		assert.equal(manager.popContext("modal"), false);
		send(manager, "keyup", { code: "KeyA" });
		send(manager, "keydown", { code: "KeyA" });
		send(manager, "keydown", { code: "KeyC" });
		manager.popContext("overlay");

		assert.deepEqual(events, ["trigger:modal", "trigger:overlay", "trigger:new", "trigger:overlay"]);

	});

	it("applies new bindings after synchronous settings change listeners", () => {

		const manager = createInputManager();
		const { settings } = manager;
		const press = { kind: "press", input: "KeyA" } as const;
		settings.bindings.bind({ ...press, action: "original" });
		settings.bindings.defineContext("overlay", [{ kind: "press", input: "KeyB", action: "overlay" }]);
		manager.pushContext("overlay");
		const events = record(manager);
		send(manager, "keydown", { code: "KeyB" });

		settings.addEventListener("change", () => {

			send(manager, "keydown", { code: "KeyA" });
			send(manager, "keyup", { code: "KeyA" });

		});
		settings.bindings.bind({ ...press, action: "added", priority: 1 });
		send(manager, "keydown", { code: "KeyA" });

		assert.deepEqual(events, ["trigger:overlay", "trigger:original", "trigger:added"]);

	});

	it("applies a live context rebind while preserving a matching hold", () => {

		const manager = createInputManager();
		const { settings } = manager;
		const drive = { kind: "hold", input: "KeyW", action: "drive" } as const;
		const vehicle = settings.bindings.defineContext("vehicle", [drive]);
		manager.pushContext("vehicle");
		const events = record(manager);
		send(manager, "keydown", { code: "KeyW" });
		send(manager, "keydown", { code: "ArrowUp" });

		vehicle.set([
			{ ...drive, input: "ArrowUp" },
			{ kind: "press", input: "KeyB", action: "horn" }
		]);
		send(manager, "keydown", { code: "KeyB" });
		send(manager, "keyup", { code: "KeyW" });
		send(manager, "keyup", { code: "ArrowUp" });

		assert.deepEqual(events, ["activate:drive", "trigger:horn", "deactivate:drive"]);

	});

	it("resolves active IDs against the replacement settings", () => {

		const manager = createInputManager();
		const { bindings } = manager.settings;
		const drive = { kind: "hold", input: "KeyW", action: "drive" } as const;
		const vehicle = bindings.defineContext("vehicle", [drive]);
		manager.pushContext("vehicle");
		const events = record(manager);
		send(manager, "keydown", { code: "KeyW" });

		const replacement = bindings.clone();
		replacement.getContext("vehicle")?.set([{ ...drive, action: "reverse" }]);
		bindings.copy(replacement);
		vehicle.clear();
		send(manager, "keyup", { code: "KeyW" });

		assert.deepEqual(events, ["activate:drive", "deactivate:drive", "activate:reverse", "deactivate:reverse"]);

	});

	it("keeps activations independent when managers share the same named contexts", () => {

		const settings = new InputSettings();
		settings.bindings.bind({ action: "base", kind: "release", input: "KeyA" });
		settings.bindings.defineContext("context", [{ action: "context", kind: "release", input: "KeyA" }]);
		const manager = createInputManager({ settings });
		const other = createInputManager({ settings });
		const saved = settings.toJSON();
		const events = record(manager);
		const otherEvents = record(other);

		manager.enabled = false;
		manager.pushContext("context");
		manager.enabled = true;
		assert.throws(() => manager.pushContext("unknown"), RangeError);

		for(const target of [manager, other]) {

			send(target, "keydown", { code: "KeyA" });
			send(target, "keyup", { code: "KeyA" });

		}

		assert.deepEqual(events, ["reset", "trigger:context"]);
		assert.deepEqual(otherEvents, ["trigger:base"]);
		assert.deepEqual(settings.toJSON(), saved);

	});

	it("advances eligible sequences and clears partial progress on stack changes and binding edits", () => {

		const manager = createInputManager();
		manager.settings.bindings.bind({ action: "base", kind: "sequence", inputs: ["KeyG", "KeyH"], priority: 100 });
		const inactive = manager.settings.bindings.defineContext("empty", []);
		manager.settings.bindings.defineContext("overlay", [{ action: "overlay", kind: "press", input: "KeyH" }]);
		const events = record(manager);
		const press = (code: string) => {

			send(manager, "keydown", { code, timeStamp: 0 });
			send(manager, "keyup", { code });

		};

		press("KeyG");
		manager.pushContext("empty");
		press("KeyH");
		press("KeyG");
		manager.popContext("empty");
		press("KeyH");
		press("KeyG");
		inactive.bind({ action: "cancel", kind: "press", input: "Escape" });
		press("KeyH");
		press("KeyG");
		press("KeyH");

		manager.pushContext("overlay");
		press("KeyG");
		press("KeyH");

		assert.deepEqual(events, ["trigger:base", "trigger:overlay"]);

	});

	it("matches wheel axes independently and discards the pending axis when a listener pushes a context", () => {

		const manager = createInputManager();
		manager.settings.bindings.bind({ action: "pan", kind: "wheel", rotation: "right" });
		manager.settings.bindings.defineContext("zoom", [{ action: "zoom", kind: "wheel", rotation: "up" }]);
		manager.settings.bindings.defineContext("modal", [], { mode: "modal" });
		manager.pushContext("zoom");
		const events = record(manager);
		const deltas: number[][] = [];
		manager.addEventListener("wheel", ({ deltaX, deltaY }) => deltas.push([deltaX, deltaY]));
		const wheel = { deltaX: 10, deltaY: -10, deltaMode: 0 };
		assert.equal(send(manager, "wheel", wheel).defaultPrevented, true);

		manager.addEventListener("wheel", ({ action }) => {

			if(action === "zoom") {

				manager.pushContext("modal");

			}

		});

		assert.equal(send(manager, "wheel", wheel).defaultPrevented, true);
		assert.equal(send(manager, "wheel", wheel).defaultPrevented, false);
		assert.deepEqual(events, ["wheel:zoom", "wheel:pan", "wheel:zoom"]);
		assert.deepEqual(deltas, [[0, -10], [10, 0], [0, -10]]);

	});

	it("limits context menu suppression and higher click counts to eligible layers", ({ mock }) => {

		mock.timers.enable({ apis: ["setTimeout"] });
		const manager = createInputManager();
		manager.settings.bindings.set([
			{ action: "right", kind: "press", input: PointerButton.SECONDARY },
			{ action: "double", kind: "click", count: 2 }
		]);
		const single: Binding = { action: "single", kind: "click", exclusive: true };
		manager.settings.bindings.defineContext("overlay", [single]);
		manager.settings.bindings.defineContext("modal", [single], { mode: "modal" });
		manager.pushContext("overlay");
		const events = record(manager);
		const click = (detail: number) => {

			send(manager, "mousedown", { button: PointerButton.MAIN });
			send(manager, "mouseup", { button: PointerButton.MAIN });
			send(manager, "click", { button: PointerButton.MAIN, detail, pointerType: "mouse" });

		};

		assert.equal(send(manager, "contextmenu").defaultPrevented, true);
		click(1);
		assert.deepEqual(events, []);
		click(2);
		click(1);
		assert.deepEqual(events, ["trigger:double"]);

		manager.popContext("overlay");
		manager.pushContext("modal");
		assert.equal(send(manager, "contextmenu").defaultPrevented, false);
		mock.timers.tick(manager.settings.pointer.multiClickInterval);
		assert.deepEqual(events, ["trigger:double"]);
		click(2);
		assert.deepEqual(events, ["trigger:double", "trigger:single"]);

	});

});
