import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InputManager, PointerButton, PointerSource, WheelDeltaMode } from "inpt";
import { closeTo } from "../../support/assert.ts";
import {
	createInputManager,
	createInputTarget,
	createPointerLockTarget,
	point,
	record,
	send,
	touchTap
} from "../../support/inputEvents.ts";

describe("InputManager", () => {

	it("fires a shared wheel action once when both axes match", () => {

		const manager = createInputManager();
		manager.settings.bindings.set([
			{ action: "pan", kind: "wheel", rotation: "down" },
			{ action: "pan", kind: "wheel", rotation: "left" }
		]);

		const events = record(manager);
		const deltas: number[][] = [];
		manager.addEventListener("wheel", ({ deltaX, deltaY, deltaMode }) => deltas.push([deltaX, deltaY, deltaMode]));

		const deltaMode = WheelDeltaMode.LINE;
		assert.equal(send(manager, "wheel", { deltaX: 0, deltaY: 0, deltaMode }).defaultPrevented, false);
		assert.equal(send(manager, "wheel", { deltaX: -2.5, deltaY: 3, deltaMode }).defaultPrevented, true);
		assert.deepEqual(events, ["wheel:pan"]);
		assert.deepEqual(deltas, [[-2.5, 3, deltaMode]]);

	});

	it("discards a pending horizontal wheel action if the vertical action changes bindings", () => {

		const manager = createInputManager();
		manager.settings.bindings.set([
			{ action: "zoom", kind: "wheel", rotation: "up" },
			{ action: "pan", kind: "wheel", rotation: "right" }
		]);

		const events = record(manager);
		manager.addEventListener("wheel", () => manager.settings.bindings.clear());

		const wheel = send(manager, "wheel", { deltaX: 10, deltaY: -10, deltaMode: WheelDeltaMode.PIXEL });
		assert.equal(wheel.defaultPrevented, true);
		assert.deepEqual(events, ["wheel:zoom"]);

	});

	it("handles each pointer event once when multiple pointer sources are configured", () => {

		const manager = createInputManager({ sources: [new PointerSource(), new PointerSource()] });
		manager.settings.bindings.bind({ action: "zoom", kind: "wheel", rotation: "up" });
		const events = record(manager);

		send(manager, "wheel", { deltaX: 0, deltaY: -10, deltaMode: WheelDeltaMode.PIXEL });

		assert.deepEqual(events, ["wheel:zoom"]);

	});

	it("listens for keys on the current element and detaches from the old element", () => {

		const { document, element } = createInputTarget();
		const manager = createInputManager({ domElement: element });
		manager.settings.bindings.bind({ action: "select", kind: "press", input: "KeyA" });
		const events = record(manager);

		const press = send(manager, "keydown", { code: "KeyA" });
		send(manager, "keyup", { code: "KeyA" });
		document.dispatchEvent(press);
		assert.deepEqual(events, ["trigger:select"]);

		manager.domElement = createInputTarget().element;
		element.dispatchEvent(press);
		assert.deepEqual(events, ["trigger:select", "reset"]);

		send(manager, "keydown", { code: "KeyA" });
		assert.deepEqual(events, ["trigger:select", "reset", "trigger:select"]);

	});

	it("matches gamepad buttons with keyboard modifiers and shares holds across sources", () => {

		const manager = createInputManager();
		const button = "gamepad:South";
		const first = Symbol();
		const second = Symbol();

		manager.settings.bindings.set([
			{ action: "jump", kind: "hold", input: button },
			{ action: "down", kind: "press", input: button, requires: ["Ctrl"] },
			{ action: "up", kind: "release", input: button, requires: ["Ctrl"] }
		]);

		manager.settings.fromJSON(JSON.stringify(manager.settings));

		const events = record(manager);
		send(manager, "keydown", { code: "ControlLeft" });
		manager.pressInput(button, 0, first);
		manager.pressInput(button, 1, second);
		manager.resetGamepadInputs(first, "gamepad:", [button]);
		assert.deepEqual(events, ["activate:jump", "trigger:down"]);

		manager.releaseInput(button, second);
		assert.deepEqual(events, ["activate:jump", "trigger:down", "deactivate:jump", "trigger:up"]);

	});

	it("clears gamepad sequence progress on disconnection", () => {

		const manager = createInputManager();
		const button = "gamepad:South";
		const source = Symbol();
		manager.settings.bindings.bind({ action: "combo", kind: "sequence", inputs: [button, "KeyA"] });

		const events = record(manager);
		manager.pressInput(button, 0, source);
		manager.releaseInput(button, source);
		manager.resetGamepadInputs(source, "gamepad:", [button]);
		send(manager, "keydown", { code: "KeyA", timeStamp: 1 });
		send(manager, "keyup", { code: "KeyA" });
		assert.deepEqual(events, []);

		manager.pressInput(button, 2, source);
		manager.releaseInput(button, source);
		send(manager, "keydown", { code: "KeyA", timeStamp: 3 });
		assert.deepEqual(events, ["trigger:combo"]);

	});

	it("matches ordered holds across unrelated presses and preserves the generic modifier's press order", () => {

		const manager = createInputManager();
		manager.settings.bindings.bind({ action: "constrain", kind: "orderedHold", inputs: ["Ctrl", "KeyG", "KeyX"] });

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

		const manager = createInputManager();
		const chord = { kind: "hold", input: "KeyA", requires: ["Ctrl", "Shift"] } as const;
		manager.settings.bindings.set([
			{ action: "base", kind: "hold", input: "KeyA" },
			{ action: "modifier", kind: "hold", input: "KeyA", requires: ["Ctrl"] },
			{ action: "both-first", ...chord },
			{ action: "both-later", ...chord },
			{ action: "priority", kind: "hold", input: "KeyA", requires: ["Alt"], priority: 1 },
			{ action: "independent", kind: "hold", input: "KeyB" }
		]);

		const events = record(manager);

		for(const code of ["KeyA", "ControlLeft", "ShiftLeft", "AltRight", "KeyB"]) {

			send(manager, "keydown", { code });

		}

		send(manager, "keyup", { code: "AltRight" });

		assert.deepEqual(events, [
			"activate:base",
			"deactivate:base",
			"activate:modifier",
			"deactivate:modifier",
			"activate:both-first",
			"deactivate:both-first",
			"activate:priority",
			"activate:independent",
			"deactivate:priority",
			"activate:both-first"
		]);

	});

	it("keeps a shared action active until its last matching binding ends", () => {

		const manager = createInputManager();
		manager.settings.bindings.set([
			{ action: "move", kind: "hold", input: "Space" },
			{ action: "move", kind: "hold", input: PointerButton.MAIN }
		]);

		const events = record(manager);

		send(manager, "keydown", { code: "Space" });
		send(manager, "mousedown", { button: PointerButton.MAIN });
		send(manager, "keyup", { code: "Space" });
		send(manager, "mouseup", { button: PointerButton.MAIN });

		assert.deepEqual(events, ["activate:move", "deactivate:move"]);

	});

	it("matches key release bindings with requirements held at keyup", () => {

		const manager = createInputManager();
		manager.settings.bindings.set([
			{ action: "held", kind: "hold", input: "KeyS" },
			{ action: "plain", kind: "release", input: "KeyS" },
			{ action: "save", kind: "release", input: "KeyS", requires: ["Ctrl"] }
		]);
		const events = record(manager);

		assert.equal(send(manager, "keyup", { code: "KeyS" }).defaultPrevented, false);
		send(manager, "keydown", { code: "KeyS" });
		send(manager, "keydown", { code: "ControlLeft" });
		assert.deepEqual(events, ["activate:held"]);
		assert.equal(send(manager, "keyup", { code: "KeyS" }).defaultPrevented, true);
		assert.equal(send(manager, "keyup", { code: "KeyS" }).defaultPrevented, false);

		send(manager, "keydown", { code: "KeyS" });
		send(manager, "keyup", { code: "ControlLeft" });
		send(manager, "keyup", { code: "KeyS" });

		assert.deepEqual(events, [
			"activate:held",
			"deactivate:held",
			"trigger:save",
			"activate:held",
			"deactivate:held",
			"trigger:plain"
		]);

	});

	it("releases generic modifiers on the last keyup and forgets held keys on reset", () => {

		const manager = createInputManager();
		manager.settings.bindings.bind({ action: "released", kind: "release", input: "Ctrl" });
		const events = record(manager);

		send(manager, "keydown", { code: "ControlLeft" });
		send(manager, "keydown", { code: "ControlRight" });
		send(manager, "keyup", { code: "ControlLeft" });
		assert.deepEqual(events, []);
		send(manager, "keyup", { code: "ControlRight" });
		send(manager, "keydown", { code: "ControlLeft" });
		send(manager, "blur");
		send(manager, "keyup", { code: "ControlLeft" });

		assert.deepEqual(events, ["trigger:released", "reset"]);

	});

	it("keeps a pointer button held across mouse, touch and pen until the last release", () => {

		const manager = createInputManager();
		manager.settings.bindings.bind({ action: "move", kind: "hold", input: PointerButton.MAIN });
		const events = record(manager);
		const touch = point(2, 0, 0);
		const pen = point(3, 10, 10, "pen");

		send(manager, "mousedown", { button: PointerButton.MAIN });
		send(manager, "pointerdown", touch);
		send(manager, "pointerdown", pen);
		send(manager, "mouseup", { button: PointerButton.MAIN });
		send(manager, "pointerup", touch);
		assert.deepEqual(events, ["activate:move"]);

		send(manager, "pointerup", pen);
		assert.deepEqual(events, ["activate:move", "deactivate:move"]);

	});

	it("rematches a held control after a bulk edit", () => {

		const manager = createInputManager();
		manager.settings.bindings.bind({ action: "old", kind: "hold", input: "KeyA" });
		const events = record(manager);

		send(manager, "keydown", { code: "KeyA" });

		manager.settings.bindings.set([
			{ action: "new", kind: "hold", input: "KeyA" },
			{ action: "other", kind: "hold", input: "KeyB" }
		]);

		assert.deepEqual(events, ["activate:old", "deactivate:old", "activate:new"]);
		send(manager, "keyup", { code: "KeyA" });

		assert.equal(events.at(-1), "deactivate:new");

	});

	it("stops a held-action switch if a listener edits bindings during dispatch", () => {

		const manager = createInputManager();
		manager.settings.bindings.set([
			{ action: "plain", kind: "hold", input: "KeyA" },
			{ action: "modified", kind: "hold", input: "KeyA", requires: ["Ctrl"] }
		]);

		const events = record(manager);

		manager.addEventListener("deactivate", () => manager.settings.bindings.clear());
		send(manager, "keydown", { code: "KeyA" });
		send(manager, "keydown", { code: "ControlLeft" });

		assert.deepEqual(events, ["activate:plain", "deactivate:plain"]);

	});

	it("requires released sequence steps and clears progress after a gap, unrelated press, or blur", () => {

		const manager = createInputManager();
		manager.settings.bindings
			.bind({ action: "sequence", kind: "sequence", inputs: ["KeyG", "KeyX"], maxGap: 100 });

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

	it("advances overlapping sequences independently before selecting a trigger", () => {

		const manager = createInputManager();
		manager.settings.bindings
			.bind({ action: "short", kind: "sequence", inputs: ["KeyG", "KeyX"] })
			.bind({ action: "long", kind: "sequence", inputs: ["KeyG", "KeyX", "KeyY"] });

		const events = record(manager);

		for(const code of ["KeyG", "KeyX", "KeyY"]) {

			send(manager, "keydown", { code });
			send(manager, "keyup", { code });

		}

		assert.deepEqual(events, ["trigger:short", "trigger:long"]);

	});

	it("waits for higher click counts and cancels pending exclusive clicks on reset", ({ mock }) => {

		mock.timers.enable({ apis: ["setTimeout"] });
		const manager = createInputManager();
		const click = { kind: "click" } as const;
		const { bindings, pointer } = manager.settings;
		bindings.bind({ action: "exclusive", ...click, exclusive: true }).bind({ action: "double", ...click, count: 2 });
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

	it("counts touch and pen taps separately and rejects long pen presses", () => {

		const manager = createInputManager();
		manager.settings.bindings.set([
			{ action: "tap", kind: "tap" },
			{ action: "double-tap", kind: "tap", count: 2 },
			{ action: "mouse-click", kind: "click" }
		]);

		const events = record(manager);

		const touch = { ...point(1, 0, 0), isPrimary: true };
		const pen = { ...point(2, 0, 0, "pen"), isPrimary: true };

		send(manager, "pointerdown", { ...touch, timeStamp: 0 });
		send(manager, "pointerup", { ...touch, timeStamp: 10 });
		send(manager, "pointerdown", { ...pen, timeStamp: 80 });
		send(manager, "pointerup", { ...pen, timeStamp: 100 });
		send(manager, "click", { ...pen, detail: 1 });

		send(manager, "pointerdown", { ...pen, timeStamp: 200 });
		send(manager, "pointerup", { ...pen, timeStamp: 500 });

		assert.deepEqual(events, ["trigger:tap", "trigger:tap"]);

	});

	it("cancels tap candidates and pending exclusive taps when touch and pen overlap", ({ mock }) => {

		mock.timers.enable({ apis: ["setTimeout"] });

		const manager = createInputManager();
		manager.settings.bindings
			.bind({ action: "tap", kind: "tap", exclusive: true })
			.bind({ action: "double", kind: "tap", count: 2 });

		const events = record(manager);
		const touch = { ...point(1, 0, 0), isPrimary: true };
		const pen = { ...point(2, 1, 0, "pen"), isPrimary: true };

		send(manager, "pointerdown", { ...touch, timeStamp: 0 });
		send(manager, "pointerup", { ...touch, timeStamp: 10 });
		send(manager, "pointerdown", { ...touch, timeStamp: 20 });
		send(manager, "pointerdown", { ...pen, timeStamp: 30 });
		send(manager, "pointerup", { ...touch, timeStamp: 40 });
		send(manager, "pointerup", { ...pen, timeStamp: 50 });
		mock.timers.tick(manager.settings.pointer.multiClickInterval);

		assert.deepEqual(events, []);

		send(manager, "pointerdown", { ...touch, timeStamp: 60 });
		send(manager, "pointerup", { ...touch, timeStamp: 70 });
		mock.timers.tick(manager.settings.pointer.multiClickInterval);
		assert.deepEqual(events, ["trigger:tap"]);

	});

	it("triggers an exact touch group once, with requirements checked on the final release", () => {

		const manager = createInputManager();
		manager.settings.bindings
			.bind({ action: "single", kind: "tap" })
			.bind({ action: "pair", kind: "tap", pointers: 2, requires: ["Ctrl"] })
			.bind({ action: "zoom", kind: "pinch" });

		const events = record(manager);
		const primary = { ...point(1, 0, 0), isPrimary: true };
		const secondary = { ...point(2, 20, 0), isPrimary: false };

		send(manager, "pointerdown", { ...primary, timeStamp: 0 });
		send(manager, "pointerdown", { ...secondary, timeStamp: 10 });
		send(manager, "pointerup", { ...primary, timeStamp: 20 });
		assert.deepEqual(events, ["activate:zoom", "deactivate:zoom"]);

		send(manager, "keydown", { code: "ControlLeft" });
		send(manager, "pointerup", { ...secondary, timeStamp: 30 });
		assert.deepEqual(events, ["activate:zoom", "deactivate:zoom", "trigger:pair"]);

		touchTap(manager, [[0, 0], [20, 0], [40, 0]], 50);
		assert.deepEqual(events.slice(3), ["activate:zoom", "deactivate:zoom"]);

	});

	it("compares repeat taps by contact count and release centroid and defers matching counts only", ({ mock }) => {

		mock.timers.enable({ apis: ["setTimeout"] });
		const manager = createInputManager();
		const tap = { kind: "tap" } as const;
		const { bindings, pointer } = manager.settings;
		bindings.bind({ action: "single", ...tap, exclusive: true })
			.bind({ action: "pair", ...tap, pointers: 2, exclusive: true })
			.bind({ action: "double-pair", ...tap, pointers: 2, count: 2 })
			.bind({ action: "double-triple", ...tap, pointers: 3, count: 2 });

		const events = record(manager);
		const pair = [[0, 0], [40, 20]] as const;
		touchTap(manager, [[20, 10]], 0);
		touchTap(manager, pair, 20);
		assert.deepEqual(events, ["trigger:single"]);

		// Reverse the contacts and shift the group so only the release centroid is within range.
		send(manager, "pointerdown", { ...point(1, 52, 20), isPrimary: true, timeStamp: 40 });
		send(manager, "pointerdown", { ...point(2, 12, 0), isPrimary: false, timeStamp: 41 });
		send(manager, "pointerup", { ...point(1, 48, 20), timeStamp: 42 });
		send(manager, "pointerup", { ...point(2, 8, 0), timeStamp: 43 });
		mock.timers.tick(pointer.multiClickInterval);
		assert.deepEqual(events, ["trigger:single", "trigger:double-pair"]);

		touchTap(manager, pair, 500);
		touchTap(manager, [[0, 0], [20, 10], [40, 20]], 520);
		touchTap(manager, pair, 540);
		assert.deepEqual(events.slice(2), ["trigger:pair"]);

		touchTap(manager, [[20, 0], [60, 20]], 560);
		assert.deepEqual(events.slice(2), ["trigger:pair", "trigger:pair"]);

		touchTap(manager, [[20, 0], [60, 20]], 1000);
		mock.timers.tick(pointer.multiClickInterval);
		assert.deepEqual(events.slice(2), ["trigger:pair", "trigger:pair", "trigger:pair", "trigger:pair"]);

	});

	it("cancels a pending single tap when a valid group forms", ({ mock }) => {

		mock.timers.enable({ apis: ["setTimeout"] });
		const manager = createInputManager();
		const tap = { kind: "tap" } as const;
		manager.settings.bindings.bind({ action: "single", ...tap, exclusive: true })
			.bind({ action: "double", ...tap, count: 2 })
			.bind({ action: "pair", ...tap, pointers: 2 });

		const events = record(manager);
		touchTap(manager, [[0, 0]], 0);
		touchTap(manager, [[0, 0], [20, 0]], 20);
		mock.timers.tick(manager.settings.pointer.multiClickInterval);
		assert.deepEqual(events, ["trigger:pair"]);

	});

	it("discards a group for excess motion, excess duration, or a new contact during release", () => {

		const manager = createInputManager();
		const tap = { kind: "tap" } as const;
		manager.settings.bindings.bind({ action: "single", ...tap }).bind({ action: "pair", ...tap, pointers: 2 });

		const events = record(manager);
		const primary = { ...point(1, 0, 0), isPrimary: true };
		const secondary = { ...point(2, 20, 0), isPrimary: false };
		const late = { ...point(3, 30, 0), isPrimary: false };

		send(manager, "pointerdown", { ...primary, timeStamp: 0 });
		send(manager, "pointerdown", { ...secondary, timeStamp: 10 });
		send(manager, "pointermove", { ...secondary, clientX: 40, timeStamp: 20 });
		send(manager, "pointermove", { ...secondary, timeStamp: 30 });
		send(manager, "pointerup", { ...secondary, timeStamp: 40 });
		send(manager, "pointerup", { ...primary, timeStamp: 50 });

		// Each contact stays down for 200 ms, while the group exceeds the 250 ms limit.
		send(manager, "pointerdown", { ...primary, timeStamp: 100 });
		send(manager, "pointerdown", { ...secondary, timeStamp: 200 });
		send(manager, "pointerup", { ...primary, timeStamp: 300 });
		send(manager, "pointerup", { ...secondary, timeStamp: 400 });

		send(manager, "pointerdown", { ...primary, timeStamp: 500 });
		send(manager, "pointerdown", { ...secondary, timeStamp: 510 });
		send(manager, "pointerup", { ...primary, timeStamp: 520 });
		send(manager, "pointerdown", { ...late, timeStamp: 530 });
		send(manager, "pointerup", { ...secondary, timeStamp: 540 });
		send(manager, "pointerup", { ...late, timeStamp: 550 });
		assert.deepEqual(events, []);

		touchTap(manager, [[0, 0], [20, 0]], 600);
		assert.deepEqual(events, ["trigger:pair"]);

	});

	it("clears unfinished groups and pending tap timers on pointer cancellation", ({ mock }) => {

		mock.timers.enable({ apis: ["setTimeout"] });
		const manager = createInputManager();
		const tap = { kind: "tap", pointers: 2 } as const;
		manager.settings.bindings
			.bind({ action: "pair", ...tap, exclusive: true })
			.bind({ action: "double", ...tap, count: 2 });

		const events = record(manager);
		const pair = [[0, 0], [20, 0]] as const;
		const primary = { ...point(1, 0, 0), isPrimary: true };
		const secondary = { ...point(2, 20, 0), isPrimary: false };
		touchTap(manager, pair, 0);
		send(manager, "pointerdown", { ...primary, timeStamp: 20 });
		send(manager, "pointerdown", { ...secondary, timeStamp: 21 });
		send(manager, "pointerup", { ...primary, timeStamp: 22 });
		send(manager, "pointercancel", { ...secondary, timeStamp: 23 });
		send(manager, "pointerup", { ...secondary, timeStamp: 24 });
		mock.timers.tick(manager.settings.pointer.multiClickInterval);
		assert.deepEqual(events, ["reset"]);

		touchTap(manager, pair, 30);
		mock.timers.tick(manager.settings.pointer.multiClickInterval);
		assert.deepEqual(events, ["reset", "trigger:pair"]);

	});

	it("emits centroid pan, pinch and signed rotation across contact changes", () => {

		const manager = createInputManager();
		manager.settings.bindings.bind({ action: "zoom", kind: "pinch" }).bind({ action: "rotate", kind: "rotate" });

		const events = record(manager);
		const moves: [number, number][] = [];
		const scales: number[] = [];
		const rotations: number[] = [];
		const centers: [number | undefined, number | undefined, number, number][] = [];

		manager.addEventListener("move", (event) => {

			const { deltaX, deltaY, centroidX, centroidY, gesturePointerCount, pointerCount } = event;

			assert.equal("scale" in event, false);
			assert.equal("rotation" in event, false);
			moves.push([deltaX, deltaY]);
			centers.push([centroidX, centroidY, gesturePointerCount, pointerCount]);

		});
		manager.addEventListener("scale", ({ action, scale }) => {

			assert.equal(action, "zoom");
			scales.push(scale);

		});
		manager.addEventListener("rotate", ({ action, rotation }) => {

			assert.equal(action, "rotate");
			rotations.push(rotation);

		});

		send(manager, "pointerdown", point(5, 0, 0));
		send(manager, "pointerdown", point(8, 10, 0));
		send(manager, "pointerdown", point(1, 1000, 1000, "mouse"));
		send(manager, "pointermove", { ...point(8, 20, 0), movementX: 0, movementY: 0 });
		assert.deepEqual(events, ["activate:zoom"]);
		assert.deepEqual(moves[0], [5, 0]);
		assert.deepEqual(scales, [2]);
		assert.deepEqual(rotations, []);

		// Adding a new lowest-ID contact changes the reference angle and pairwise distances.
		send(manager, "pointerdown", point(3, 0, 20, "pen"));
		send(manager, "pointermove", point(3, 0, 20, "pen"));
		assert.deepEqual(moves[1], [0, 0]);
		assert.deepEqual(scales, [2, 1]);
		assert.deepEqual(rotations, [0]);

		send(manager, "pointermove", point(3, 0, -40, "pen"));
		closeTo(moves[2][1], -20);
		closeTo(scales[2], (20 + 40 + Math.hypot(20, 40)) / (40 + Math.hypot(20, 20)));
		const angle = 2 * Math.PI + Math.atan2(-80, -20) - Math.atan2(40, -20);
		closeTo(rotations[1], angle);

		send(manager, "pointermove", point(3, 0, 20, "pen"));
		closeTo(rotations[2], -angle);

		send(manager, "pointermove", { ...point(1, 1001, 1000, "mouse"), movementX: 1, movementY: 0 });
		assert.deepEqual(moves[4], [1, 0]);
		assert.equal(scales.length, 4);
		assert.equal(rotations.length, 3);

		send(manager, "pointerup", point(3, 0, 20, "pen"));
		send(manager, "pointermove", point(8, 20, 0));
		assert.deepEqual(moves[5], [0, 0]);
		assert.equal(scales[4], 1);

		send(manager, "pointerup", point(8, 20, 0));
		send(manager, "pointermove", { ...point(5, 3, 4), screenX: 103, screenY: 104, movementX: 0, movementY: 0 });
		assert.deepEqual(moves[6], [3, 4]);
		assert.equal(scales.length, 5);
		assert.equal(rotations.length, 3);
		assert.deepEqual(events, ["activate:zoom", "activate:rotate", "deactivate:rotate", "deactivate:zoom"]);
		assert.deepEqual(centers, [
			[10, 0, 2, 3],
			[20 / 3, 20 / 3, 3, 4],
			[20 / 3, -40 / 3, 3, 4],
			[20 / 3, 20 / 3, 3, 4],
			[undefined, undefined, 3, 4],
			[10, 0, 2, 3],
			[3, 4, 1, 2]
		]);

	});

	it("matches a gesture binding's pointer threshold and held requirements", () => {

		const manager = createInputManager();
		manager.settings.bindings
			.bind({ action: "plain", kind: "pinch" })
			.bind({ action: "modified", kind: "pinch", minPointers: 3, requires: ["Ctrl"] });

		const events = record(manager);
		const scaledActions: string[] = [];
		const rotatedActions: string[] = [];
		manager.addEventListener("scale", ({ action }) => scaledActions.push(action));
		manager.addEventListener("rotate", ({ action }) => rotatedActions.push(action));

		send(manager, "pointerdown", point(1, 0, 0));
		send(manager, "keydown", { code: "ControlLeft" });
		send(manager, "pointerdown", point(2, 10, 0));
		send(manager, "pointermove", point(2, 20, 0));
		send(manager, "pointerdown", point(3, 0, 10));
		send(manager, "pointermove", point(3, 0, 20));
		send(manager, "keyup", { code: "ControlLeft" });
		send(manager, "pointermove", point(3, 0, 30));
		send(manager, "lostpointercapture", { pointerId: 3 });
		send(manager, "pointermove", point(1, 2, 2));

		assert.deepEqual(scaledActions, ["plain", "modified", "plain"]);
		assert.deepEqual(rotatedActions, []);
		assert.deepEqual(events, [
			"activate:plain",
			"deactivate:plain",
			"activate:modified",
			"deactivate:modified",
			"activate:plain",
			"deactivate:plain",
			"reset"
		]);

	});

	it("switches bounded gestures as contacts cross their maximum", () => {

		const manager = createInputManager();
		manager.settings.bindings
			.bind({ action: "exact-zoom", kind: "pinch", minPointers: 2, maxPointers: 2, priority: 1 })
			.bind({ action: "zoom", kind: "pinch" })
			.bind({ action: "rotate", kind: "rotate", maxPointers: 3 });

		const events = record(manager);
		const scaledActions: string[] = [];
		const rotatedActions: string[] = [];
		manager.addEventListener("scale", ({ action }) => scaledActions.push(action));
		manager.addEventListener("rotate", ({ action }) => rotatedActions.push(action));
		const third = point(3, 0, 20);
		const fourth = point(4, 20, 20);
		send(manager, "pointerdown", point(1, 0, 0));
		send(manager, "pointerdown", point(2, 20, 0));
		send(manager, "pointermove", point(2, 30, 0));
		send(manager, "pointerdown", third);
		send(manager, "pointermove", point(3, 5, 20));
		send(manager, "pointerdown", fourth);
		send(manager, "pointermove", point(4, 25, 20));
		send(manager, "pointerup", fourth);
		send(manager, "pointermove", point(3, 0, 20));
		send(manager, "pointerup", third);
		send(manager, "pointermove", point(2, 20, 0));

		assert.deepEqual(scaledActions, ["exact-zoom", "zoom", "zoom", "zoom", "exact-zoom"]);
		assert.deepEqual(rotatedActions, ["rotate", "rotate"]);
		assert.deepEqual(events, [
			"activate:exact-zoom",
			"deactivate:exact-zoom",
			"activate:zoom",
			"activate:rotate",
			"deactivate:rotate",
			"activate:rotate",
			"deactivate:zoom",
			"deactivate:rotate",
			"activate:exact-zoom"
		]);

	});

	it("drops remaining gesture events when a listener clears their bindings", () => {

		for(const type of ["move", "scale"] as const) {

			const manager = createInputManager();
			manager.settings.bindings.bind({ action: "zoom", kind: "pinch" }).bind({ action: "rotate", kind: "rotate" });
			const updates: string[] = [];
			manager.addEventListener("scale", event => updates.push(event.type));
			manager.addEventListener("rotate", event => updates.push(event.type));
			manager.addEventListener(type, () => manager.settings.bindings.clear());

			send(manager, "pointerdown", point(1, 0, 0));
			send(manager, "pointerdown", point(2, 20, 0));
			send(manager, "pointerdown", point(3, 0, 20));
			send(manager, "pointermove", point(3, 10, 30));

			assert.deepEqual(updates, type === "move" ? [] : ["scale"]);

		}

	});

	it("keeps a lock that resolves after the lock-hold button is released", async() => {

		const request = Promise.withResolvers<void>();
		const { document, element } = createPointerLockTarget(() => request.promise);
		const manager = new InputManager({ domElement: element });
		const button = PointerButton.MAIN;
		manager.settings.pointer.setLockBehavior(button, "lock-hold");

		send(manager, "mousedown", { button });
		send(manager, "mouseup", { button });
		document.pointerLockElement = element;
		document.dispatchEvent(new Event("pointerlockchange"));
		assert.equal(manager.pointerLocked, true);

		request.resolve();
		await request.promise;
		assert.equal(manager.pointerLocked, true);

	});

	it("pauses lock-hold movement on release and resumes it without requesting another lock", async({ mock }) => {

		const request = Promise.withResolvers<void>();
		const requestPointerLock = mock.fn(() => request.promise);
		const { document, element } = createPointerLockTarget(requestPointerLock);
		const manager = new InputManager({ domElement: element });
		const button = PointerButton.MAIN;
		const secondary = PointerButton.SECONDARY;
		manager.settings.pointer.setLockBehavior(button, "lock-hold");
		manager.settings.bindings.bind({ action: "look", kind: "hold", input: button });
		const events = record(manager);
		const moves: number[] = [];
		manager.addEventListener("move", ({ deltaX }) => moves.push(deltaX));

		send(manager, "pointerdown", point(1, 0, 0, "mouse"));
		send(manager, "mousedown", { button });
		document.pointerLockElement = element;
		document.dispatchEvent(new Event("pointerlockchange"));
		request.resolve();
		await request.promise;

		send(manager, "pointermove", point(1, 2, 0, "mouse"));
		send(manager, "mousedown", { button: secondary });
		send(manager, "mouseup", { button });
		send(manager, "pointermove", point(1, 50, 0, "mouse"));
		assert.equal(manager.pointerLocked, true);
		assert.deepEqual(moves, [2]);

		send(manager, "mousedown", { button });
		send(manager, "pointermove", point(1, 53, 0, "mouse"));
		send(manager, "mouseup", { button });
		send(manager, "mouseup", { button: secondary });
		send(manager, "pointerup", point(1, 53, 0, "mouse"));
		send(manager, "pointermove", point(1, 57, 0, "mouse"));
		assert.equal(manager.pointerLocked, true);
		assert.equal(requestPointerLock.mock.callCount(), 1);
		assert.deepEqual(moves, [2, 3]);
		assert.deepEqual(events, ["activate:look", "deactivate:look", "activate:look", "deactivate:look"]);

	});

	it("exits a late lock on the original document after the target is removed", async() => {

		const request = Promise.withResolvers<void>();
		const { document, element } = createPointerLockTarget(() => request.promise);
		const manager = new InputManager({ domElement: element });
		const button = PointerButton.MAIN;
		manager.settings.pointer.setLockBehavior(button, "lock");

		send(manager, "mousedown", { button });
		manager.domElement = null;
		document.pointerLockElement = element;
		request.resolve();
		await request.promise;

		assert.equal(document.pointerLockElement, null);

	});

	it("releases capture and removes pointer listeners from the previous target", () => {

		const { element } = createInputTarget();
		const replacement = createInputTarget().element;
		const captured = new Set<number>();

		Object.assign(element, {
			setPointerCapture: (id: number) => captured.add(id),
			hasPointerCapture: (id: number) => captured.has(id),
			releasePointerCapture: (id: number) => captured.delete(id)
		});

		element.style.touchAction = "pan-x";
		const manager = new InputManager({ domElement: element });
		manager.settings.bindings.bind({ action: "drag", kind: "hold", input: PointerButton.MAIN });
		const events = record(manager);

		send(manager, "pointerdown", { ...point(1, 0, 0), isTrusted: true });
		assert.deepEqual([...captured], [1]);
		manager.domElement = replacement;

		assert.equal(captured.size, 0);
		assert.equal(element.style.touchAction, "pan-x");
		element.dispatchEvent(Object.assign(new Event("pointerdown"), point(2, 0, 0)));
		assert.deepEqual(events, ["activate:drag", "deactivate:drag", "reset"]);
		send(manager, "pointerdown", point(3, 0, 0));
		assert.equal(events.at(-1), "activate:drag");

	});

	it("restores ordinary button holds when the lock request rejects", async({ mock }) => {

		const request = Promise.withResolvers<void>();
		const requestPointerLock = mock.fn(() => request.promise);
		const { document, element } = createPointerLockTarget(requestPointerLock);
		const manager = new InputManager({ domElement: element });
		const main = PointerButton.MAIN;
		const secondary = PointerButton.SECONDARY;
		manager.settings.pointer.setLockBehavior(main, "lock");
		manager.settings.pointer.setLockBehavior(secondary, "lock");
		manager.settings.bindings.bind({ action: "main", kind: "hold", input: main })
			.bind({ action: "secondary", kind: "hold", input: secondary });
		const events = record(manager);

		send(manager, "mousedown", { button: main });
		send(manager, "mousedown", { button: secondary });
		send(manager, "mouseup", { button: main });
		document.dispatchEvent(new Event("pointerlockerror"));
		assert.equal(requestPointerLock.mock.callCount(), 1);
		assert.deepEqual(events, ["activate:main", "activate:secondary"]);

		request.reject(new Error("Pointer lock denied"));
		await assert.rejects(request.promise, /Pointer lock denied/);
		assert.deepEqual(events, ["activate:main", "activate:secondary", "deactivate:main"]);

		send(manager, "mouseup", { button: secondary });
		assert.equal(events.at(-1), "deactivate:secondary");

	});

	it("keeps a latched button active and emits movement until the owned pointer lock ends", async() => {

		const request = Promise.withResolvers<void>();
		const { document, element } = createPointerLockTarget(() => request.promise);
		const manager = new InputManager({ domElement: element });
		const button = PointerButton.MAIN;
		const secondary = PointerButton.SECONDARY;
		manager.settings.pointer.setLockBehavior(button, "lock");
		manager.settings.pointer.setLockBehavior(secondary, "lock-hold");
		manager.settings.bindings.bind({ action: "look", kind: "hold", input: button });
		const events = record(manager);
		const moves: number[] = [];
		manager.addEventListener("move", ({ deltaX }) => moves.push(deltaX));

		send(manager, "mousedown", { button });
		document.pointerLockElement = element;
		document.dispatchEvent(new Event("pointerlockchange"));
		request.resolve();
		await request.promise;

		send(manager, "mouseup", { button });
		send(manager, "mousedown", { button: secondary });
		send(manager, "mouseup", { button: secondary });
		send(manager, "pointermove", point(1, 2, 0, "mouse"));
		assert.deepEqual(events, ["activate:look"]);
		assert.deepEqual(moves, [2]);

		document.exitPointerLock();
		assert.deepEqual(events, ["activate:look", "deactivate:look", "reset"]);

	});

	it("rebases gestures after pointer lock and clears contacts and tap timers on interruption", ({ mock }) => {

		mock.timers.enable({ apis: ["setTimeout"] });

		const document = Object.assign(new EventTarget(), { pointerLockElement: null as EventTarget | null });

		const element = Object.assign(new EventTarget(), {
			ownerDocument: document,
			style: { touchAction: "" },
			hasPointerCapture: () => false
		});

		const manager = new InputManager({ domElement: element as unknown as HTMLElement });
		const tap = { kind: "tap", pointers: 2 } as const;
		manager.settings.bindings.bind({ action: "pair", ...tap, exclusive: true })
			.bind({ action: "double", ...tap, count: 2 })
			.bind({ action: "zoom", kind: "pinch" });
		touchTap(manager, [[0, 0], [10, 0]], 0);

		const events = record(manager);
		const scales: number[] = [];
		const moves: [number | undefined, number | undefined, number][] = [];
		manager.addEventListener("scale", ({ scale }) => scales.push(scale));
		manager.addEventListener("move", ({ centroidX, centroidY, gesturePointerCount }) => {

			moves.push([centroidX, centroidY, gesturePointerCount]);

		});

		send(manager, "pointerdown", point(1, 0, 0));
		send(manager, "pointerdown", point(2, 10, 0));
		document.pointerLockElement = element;
		send(manager, "pointerlockchange");
		send(manager, "pointermove", point(2, 40, 0));
		mock.timers.tick(manager.settings.pointer.multiClickInterval);
		document.pointerLockElement = null;
		send(manager, "pointerlockchange");
		send(manager, "pointermove", point(2, 44, 0));
		send(manager, "pointercancel", point(1, 0, 0));
		send(manager, "pointercancel", point(2, 44, 0));
		send(manager, "pointermove", point(2, 50, 0));

		assert.deepEqual(scales, [1.1]);
		assert.deepEqual(moves, [[undefined, undefined, 0], [22, 0, 2]]);
		assert.deepEqual(events, ["activate:zoom", "deactivate:zoom", "activate:zoom", "deactivate:zoom", "reset"]);

	});

	it("skips gesture events when their reference geometry is degenerate", () => {

		const manager = createInputManager();
		manager.settings.bindings.bind({ action: "zoom", kind: "pinch" }).bind({ action: "rotate", kind: "rotate" });
		const scales: number[] = [];
		const angles: number[] = [];
		manager.addEventListener("scale", ({ scale }) => scales.push(scale));
		manager.addEventListener("rotate", ({ rotation }) => angles.push(rotation));

		send(manager, "pointerdown", point(1, 0, 0));
		send(manager, "pointerdown", point(2, 0, 0));
		send(manager, "pointermove", point(2, 10, 0));
		assert.deepEqual(scales, []);

		send(manager, "pointerdown", point(3, -10, 0));
		send(manager, "pointermove", point(3, -10, -5));
		assert.equal(scales.length, 1);
		assert.ok(Number.isFinite(scales[0]));
		assert.deepEqual(angles, []);

		send(manager, "pointermove", point(3, 0, -10));
		assert.equal(angles.length, 1);
		closeTo(angles[0], Math.PI / 4);

	});

});
