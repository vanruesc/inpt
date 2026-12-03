import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InputManager, PointerButton, WheelRotation } from "inpt";

/**
 * Routes an input event through the manager.
 *
 * @param manager - The manager under test.
 * @param type - The event type.
 * @param data - Additional event data.
 * @return The routed event.
 */

function send(manager: InputManager, type: string, data: Record<string, unknown> = {}): Event {

	const event = new Event(type, { cancelable: true });

	for(const [key, value] of Object.entries(data)) {

		Object.defineProperty(event, key, { value });

	}

	manager.handleEvent(event);
	return event;

}

/**
 * Records the manager's action and reset events.
 *
 * @param manager - The manager under test.
 * @return The event log.
 */

function record(manager: InputManager): string[] {

	const events: string[] = [];

	for(const type of ["activate", "deactivate", "trigger"] as const) {

		manager.addEventListener(type, ({ action }) => events.push(`${type}:${action}`));

	}

	manager.addEventListener("reset", () => events.push("reset"));
	return events;

}

describe("InputManager", () => {

	it("switches actions mid-drag and keeps generic Ctrl held across both sides", () => {

		const manager = new InputManager();
		manager.settings.bindings.set([
			{ input: { type: "input", input: PointerButton.MAIN }, action: "move" },
			{ input: { type: "chord", primary: PointerButton.MAIN, requires: ["Ctrl"] }, action: "resize" }
		]);
		const events = record(manager);

		send(manager, "mousedown", { button: PointerButton.MAIN });
		send(manager, "keydown", { code: "ControlLeft" });
		send(manager, "keydown", { code: "ControlRight" });
		send(manager, "keyup", { code: "ControlLeft" });
		send(manager, "keyup", { code: "ControlRight" });
		send(manager, "mouseup", { button: PointerButton.MAIN });

		send(manager, "keydown", { code: "ControlRight" });
		send(manager, "mousedown", { button: PointerButton.MAIN });
		send(manager, "mouseup", { button: PointerButton.MAIN });

		assert.deepEqual(events, [
			"activate:move", "deactivate:move", "activate:resize",
			"deactivate:resize", "activate:move", "deactivate:move",
			"activate:resize", "deactivate:resize"
		]);

	});

	it("matches ordered holds across unrelated presses and preserves the generic modifier's press order", () => {

		const manager = new InputManager();
		manager.settings.bindings.bind({ type: "hold", inputs: ["Ctrl", "KeyG", "KeyX"] }, "constrain");
		const events = record(manager);

		send(manager, "keydown", { code: "ControlLeft" });
		send(manager, "keydown", { code: "KeyX" });
		send(manager, "keydown", { code: "KeyG" });
		assert.deepEqual(events, []);

		send(manager, "keyup", { code: "KeyX" });
		send(manager, "keydown", { code: "ControlRight" });
		send(manager, "keyup", { code: "ControlLeft" });
		send(manager, "keydown", { code: "KeyZ" });
		send(manager, "keydown", { code: "KeyX" });
		send(manager, "keyup", { code: "KeyZ" });
		send(manager, "keyup", { code: "KeyG" });

		assert.deepEqual(events, ["activate:constrain", "deactivate:constrain"]);

	});

	it("resolves priority, requirement count, and registration order for each primary input", () => {

		const manager = new InputManager();
		const chord = { type: "chord", primary: "KeyA", requires: ["Ctrl", "Shift"] } as const;
		manager.settings.bindings.set([
			{ input: { type: "input", input: "KeyA" }, action: "base" },
			{ input: { type: "chord", primary: "KeyA", requires: ["Ctrl"] }, action: "modifier" },
			{ input: chord, action: "both-first" },
			{ input: chord, action: "both-later" },
			{ input: { type: "chord", primary: "KeyA", requires: ["Alt"] }, action: "priority", priority: 1 },
			{ input: { type: "input", input: "KeyB" }, action: "independent" }
		]);
		const events = record(manager);

		for(const code of ["KeyA", "ControlLeft", "ShiftLeft", "AltRight", "KeyB"]) {

			send(manager, "keydown", { code });

		}

		send(manager, "keyup", { code: "AltRight" });

		assert.deepEqual(events, [
			"activate:base", "deactivate:base", "activate:modifier", "deactivate:modifier",
			"activate:both-first", "deactivate:both-first", "activate:priority",
			"activate:independent", "deactivate:priority", "activate:both-first"
		]);

	});

	it("keeps a shared action active until its last matching binding ends", () => {

		const manager = new InputManager();
		manager.settings.bindings.set([
			{ input: { type: "input", input: "Space" }, action: "move" },
			{ input: { type: "input", input: PointerButton.MAIN }, action: "move" }
		]);
		const events = record(manager);

		send(manager, "keydown", { code: "Space" });
		send(manager, "mousedown", { button: PointerButton.MAIN });
		send(manager, "keyup", { code: "Space" });
		send(manager, "mouseup", { button: PointerButton.MAIN });

		assert.deepEqual(events, ["activate:move", "deactivate:move"]);

	});

	it("applies a bulk edit before emitting one reset and waits for fresh input", () => {

		const manager = new InputManager();
		manager.settings.bindings.bind({ type: "input", input: "KeyA" }, "old");
		const events = record(manager);
		manager.addEventListener("reset", () => {

			assert.deepEqual(manager.settings.bindings.toJSON().current.map(({ action }) => action), ["new", "other"]);

		});

		send(manager, "keydown", { code: "KeyA" });
		manager.settings.bindings.set([
			{ input: { type: "input", input: "KeyA" }, action: "new" },
			{ input: { type: "input", input: "KeyB" }, action: "other" }
		]);
		send(manager, "keydown", { code: "KeyA", repeat: true });
		send(manager, "keyup", { code: "KeyA" });
		send(manager, "keydown", { code: "KeyA" });

		assert.deepEqual(events, ["activate:old", "deactivate:old", "reset", "activate:new"]);

	});

	it("stops a held-action switch if a listener edits bindings during dispatch", () => {

		const manager = new InputManager();
		manager.settings.bindings.set([
			{ input: { type: "input", input: "KeyA" }, action: "plain" },
			{ input: { type: "chord", primary: "KeyA", requires: ["Ctrl"] }, action: "modified" }
		]);
		const events = record(manager);

		manager.addEventListener("deactivate", () => manager.settings.bindings.clear());
		send(manager, "keydown", { code: "KeyA" });
		send(manager, "keydown", { code: "ControlLeft" });

		assert.deepEqual(events, ["activate:plain", "deactivate:plain", "reset"]);

	});

	it("triggers commands only on fresh primary presses and consumes matching wheel events", () => {

		const manager = new InputManager();
		manager.settings.bindings.set([
			{ input: { type: "trigger", event: "press", input: "KeyS", requires: ["Ctrl"] }, action: "save" },
			{ input: { type: "trigger", event: "wheel", rotation: WheelRotation.NEGATIVE_Y }, action: "zoom" }
		]);
		const events = record(manager);

		send(manager, "keydown", { code: "KeyS" });
		send(manager, "keydown", { code: "ControlLeft" });
		send(manager, "keydown", { code: "KeyS", repeat: true });
		send(manager, "keyup", { code: "KeyS" });
		const save = send(manager, "keydown", { code: "KeyS" });
		const wheel = send(manager, "wheel", { deltaX: 0, deltaY: -10 });
		send(manager, "wheel", { deltaX: 0, deltaY: 10 });

		assert.equal(save.defaultPrevented, true);
		assert.equal(wheel.defaultPrevented, true);
		assert.deepEqual(events, ["trigger:save", "trigger:zoom"]);

	});

	it("requires released sequence steps and clears progress after a gap, unrelated press, or blur", () => {

		const manager = new InputManager();
		manager.settings.bindings.bind(
			{ type: "trigger", event: "sequence", inputs: ["KeyG", "KeyX"], maxGap: 100 }, "sequence"
		);
		const events = record(manager);

		send(manager, "keydown", { code: "KeyG", timeStamp: 0 });
		send(manager, "keydown", { code: "KeyX", timeStamp: 5 });
		send(manager, "keyup", { code: "KeyX" });
		send(manager, "keyup", { code: "KeyG" });
		send(manager, "keydown", { code: "KeyG", timeStamp: 10 });
		send(manager, "keyup", { code: "KeyG" });
		send(manager, "keydown", { code: "KeyX", timeStamp: 150 });
		send(manager, "keyup", { code: "KeyX" });
		send(manager, "keydown", { code: "KeyG", timeStamp: 200 });
		send(manager, "keyup", { code: "KeyG" });
		send(manager, "keydown", { code: "KeyZ", timeStamp: 210 });
		send(manager, "keydown", { code: "KeyX", timeStamp: 220 });
		send(manager, "keyup", { code: "KeyX" });
		send(manager, "keydown", { code: "KeyG", timeStamp: 300 });
		send(manager, "keyup", { code: "KeyG" });
		send(manager, "blur");
		send(manager, "keydown", { code: "KeyX", timeStamp: 310 });
		send(manager, "keyup", { code: "KeyX" });

		assert.deepEqual(events, ["reset"]);

		send(manager, "keydown", { code: "KeyG", timeStamp: 400 });
		send(manager, "keyup", { code: "KeyG" });
		send(manager, "keydown", { code: "KeyX", timeStamp: 450 });

		assert.deepEqual(events, ["reset", "trigger:sequence"]);

	});

	it("uses native mouse click counts and cancels pending exclusive clicks on reset", ({ mock }) => {

		mock.timers.enable({ apis: ["setTimeout"] });
		const manager = new InputManager();
		const click = { type: "trigger", event: "click" } as const;
		const { bindings, pointer } = manager.settings;
		bindings.bind(click, "single").bind({ ...click, count: 2 }, "double");
		const events = record(manager);

		/**
		 * Sends a native mouse press followed by its completed click.
		 *
		 * @param detail - The browser's native click count.
		 */

		function mouseClick(detail: number): void {

			send(manager, "mousedown", { button: PointerButton.MAIN });
			send(manager, "mouseup", { button: PointerButton.MAIN });
			send(manager, "click", { button: PointerButton.MAIN, detail, pointerType: "mouse" });

		}

		mouseClick(1);
		mouseClick(2);
		assert.deepEqual(events, ["trigger:single", "trigger:double"]);

		bindings.unbind(click);
		bindings.bind({ ...click, exclusive: true }, "exclusive");
		events.length = 0;

		mouseClick(1);
		assert.deepEqual(events, []);
		mouseClick(2);
		mock.timers.tick(pointer.multiClickInterval);
		assert.deepEqual(events, ["trigger:double"]);

		mouseClick(1);
		mock.timers.tick(pointer.multiClickInterval);
		assert.deepEqual(events, ["trigger:double", "trigger:exclusive"]);

		mouseClick(2); // The earlier exclusive wait already closed that series.
		send(manager, "blur");
		mock.timers.tick(pointer.multiClickInterval);
		mouseClick(2);
		mock.timers.tick(pointer.multiClickInterval);
		assert.deepEqual(events, ["trigger:double", "trigger:exclusive", "reset", "trigger:exclusive"]);

	});

	it("recognizes touch and pen taps once, discarding long, moved, and canceled presses", () => {

		const manager = new InputManager();
		manager.settings.bindings.set([
			{ input: { type: "trigger", event: "tap" }, action: "tap" },
			{ input: { type: "trigger", event: "tap", count: 2 }, action: "double-tap" },
			{ input: { type: "trigger", event: "click" }, action: "mouse-click" }
		]);
		const events = record(manager);
		const touch = {
			pointerId: 1, pointerType: "touch", isPrimary: true, button: PointerButton.MAIN, clientX: 0, clientY: 0
		};
		const pen = { ...touch, pointerId: 2, pointerType: "pen" };

		send(manager, "pointerdown", { ...touch, timeStamp: 0 });
		send(manager, "pointerup", { ...touch, timeStamp: 10 });
		send(manager, "click", { ...touch, detail: 1 });
		send(manager, "pointerdown", { ...touch, timeStamp: 50 });
		send(manager, "pointerup", { ...touch, timeStamp: 60 });
		send(manager, "click", { ...touch, detail: 2 });
		send(manager, "pointerdown", { ...pen, timeStamp: 80 });
		send(manager, "pointerup", { ...pen, timeStamp: 100 });
		send(manager, "click", { ...pen, detail: 1 });

		send(manager, "pointerdown", { ...pen, timeStamp: 200 });
		send(manager, "pointerup", { ...pen, timeStamp: 500 });
		send(manager, "pointerdown", { ...touch, timeStamp: 510 });
		send(manager, "pointermove", { ...touch, clientX: 30, timeStamp: 515 });
		send(manager, "pointerup", { ...touch, timeStamp: 520 });
		send(manager, "pointerdown", { ...touch, timeStamp: 530 });
		send(manager, "pointercancel", { ...touch, timeStamp: 540 });
		send(manager, "pointerup", { ...touch, timeStamp: 550 });

		assert.deepEqual(events, ["trigger:tap", "trigger:double-tap", "trigger:tap", "reset"]);

	});

});
