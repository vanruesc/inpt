import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { InputManager, PointerButton } from "inpt";
import { closeTo } from "../../support/assert.ts";
import { point, record, send } from "../../support/inputEvents.ts";

/**
 * Sends a group tap at the given contact positions.
 *
 * @param manager - The manager under test.
 * @param positions - Viewport coordinates, starting with the primary touch.
 * @param timeStamp - The time of the first press.
 */

function touchTap(manager: InputManager, positions: readonly (readonly [number, number])[], timeStamp: number): void {

	const contacts = positions.map(([x, y], i) => ({ ...point(i + 1, x, y), isPrimary: i === 0 }));

	for(const [i, contact] of contacts.entries()) {

		send(manager, "pointerdown", { ...contact, timeStamp: timeStamp + i });

	}

	for(const [i, contact] of contacts.entries()) {

		send(manager, "pointerup", { ...contact, timeStamp: timeStamp + contacts.length + i });

	}

}

describe("InputManager", () => {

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
			"activate:base", "deactivate:base",
			"activate:modifier", "deactivate:modifier",
			"activate:both-first", "deactivate:both-first",
			"activate:priority", "activate:independent", "deactivate:priority",
			"activate:both-first"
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

	it("requires released sequence steps and clears progress after a gap, unrelated press, or blur", () => {

		const manager = new InputManager();
		manager.settings.bindings
			.bind({ type: "trigger", event: "sequence", inputs: ["KeyG", "KeyX"], maxGap: 100 }, "sequence");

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

		const manager = new InputManager();
		manager.settings.bindings
			.bind({ type: "trigger", event: "sequence", inputs: ["KeyG", "KeyX"] }, "short")
			.bind({ type: "trigger", event: "sequence", inputs: ["KeyG", "KeyX", "KeyY"] }, "long");

		const events = record(manager);

		for(const code of ["KeyG", "KeyX", "KeyY"]) {

			send(manager, "keydown", { code });
			send(manager, "keyup", { code });

		}

		assert.deepEqual(events, ["trigger:short", "trigger:long"]);

	});

	it("waits for higher click counts and cancels pending exclusive clicks on reset", ({ mock }) => {

		mock.timers.enable({ apis: ["setTimeout"] });
		const manager = new InputManager();
		const click = { type: "trigger", event: "click" } as const;
		const { bindings, pointer } = manager.settings;
		bindings.bind({ ...click, exclusive: true }, "exclusive").bind({ ...click, count: 2 }, "double");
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

		const manager = new InputManager();
		manager.settings.bindings.set([
			{ input: { type: "trigger", event: "tap" }, action: "tap" },
			{ input: { type: "trigger", event: "tap", count: 2 }, action: "double-tap" },
			{ input: { type: "trigger", event: "click" }, action: "mouse-click" }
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

		const manager = new InputManager();
		manager.settings.bindings
			.bind({ type: "trigger", event: "tap", exclusive: true }, "tap")
			.bind({ type: "trigger", event: "tap", count: 2 }, "double");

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

		const manager = new InputManager();
		manager.settings.bindings
			.bind({ type: "trigger", event: "tap" }, "single")
			.bind({ type: "trigger", event: "tap", pointers: 2, requires: ["Ctrl"] }, "pair")
			.bind({ type: "pinch" }, "zoom");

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
		const manager = new InputManager();
		const tap = { type: "trigger", event: "tap" } as const;
		const { bindings, pointer } = manager.settings;
		bindings.bind({ ...tap, exclusive: true }, "single")
			.bind({ ...tap, pointers: 2, exclusive: true }, "pair")
			.bind({ ...tap, pointers: 2, count: 2 }, "double-pair")
			.bind({ ...tap, pointers: 3, count: 2 }, "double-triple");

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
		const manager = new InputManager();
		const tap = { type: "trigger", event: "tap" } as const;
		manager.settings.bindings.bind({ ...tap, exclusive: true }, "single")
			.bind({ ...tap, count: 2 }, "double")
			.bind({ ...tap, pointers: 2 }, "pair");

		const events = record(manager);
		touchTap(manager, [[0, 0]], 0);
		touchTap(manager, [[0, 0], [20, 0]], 20);
		mock.timers.tick(manager.settings.pointer.multiClickInterval);
		assert.deepEqual(events, ["trigger:pair"]);

	});

	it("discards a group for excess motion, excess duration, or a new contact during release", () => {

		const manager = new InputManager();
		const tap = { type: "trigger", event: "tap" } as const;
		manager.settings.bindings.bind(tap, "single").bind({ ...tap, pointers: 2 }, "pair");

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
		const manager = new InputManager();
		const tap = { type: "trigger", event: "tap", pointers: 2 } as const;
		manager.settings.bindings.bind({ ...tap, exclusive: true }, "pair").bind({ ...tap, count: 2 }, "double");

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

		const manager = new InputManager();
		manager.settings.bindings.bind({ type: "pinch" }, "zoom").bind({ type: "rotate" }, "rotate");

		const events = record(manager);
		const moves: { deltaX: number; deltaY: number; scale?: number; rotation?: number }[] = [];
		const centers: [number | undefined, number | undefined, number, number][] = [];

		manager.addEventListener("move", (event) => {

			const { deltaX, deltaY, scale, rotation, centroidX, centroidY, gesturePointerCount, pointerCount } = event;

			moves.push({ deltaX, deltaY, scale, rotation });
			centers.push([centroidX, centroidY, gesturePointerCount, pointerCount]);

		});

		send(manager, "pointerdown", point(5, 0, 0));
		send(manager, "pointerdown", point(8, 10, 0));
		send(manager, "pointerdown", point(1, 1000, 1000, "mouse"));
		send(manager, "pointermove", { ...point(8, 20, 0), movementX: 0, movementY: 0 });
		assert.deepEqual(events, ["activate:zoom"]);
		assert.deepEqual(moves[0], { deltaX: 5, deltaY: 0, scale: 2, rotation: undefined });

		// Adding a new lowest-ID contact changes the reference angle and pairwise distances.
		send(manager, "pointerdown", point(3, 0, 20, "pen"));
		send(manager, "pointermove", point(3, 0, 20, "pen"));
		assert.deepEqual(moves[1], { deltaX: 0, deltaY: 0, scale: 1, rotation: 0 });

		send(manager, "pointermove", point(3, 0, -40, "pen"));
		closeTo(moves[2].deltaY, -20);
		closeTo(moves[2].scale, (20 + 40 + Math.hypot(20, 40)) / (40 + Math.hypot(20, 20)));
		const angle = 2 * Math.PI + Math.atan2(-80, -20) - Math.atan2(40, -20);
		closeTo(moves[2].rotation, angle);

		send(manager, "pointermove", point(3, 0, 20, "pen"));
		closeTo(moves[3].rotation, -angle);

		send(manager, "pointermove", { ...point(1, 1001, 1000, "mouse"), movementX: 1, movementY: 0 });
		assert.deepEqual(moves[4], { deltaX: 1, deltaY: 0, scale: undefined, rotation: undefined });

		send(manager, "pointerup", point(3, 0, 20, "pen"));
		send(manager, "pointermove", point(8, 20, 0));
		assert.deepEqual(moves[5], { deltaX: 0, deltaY: 0, scale: 1, rotation: undefined });

		send(manager, "pointerup", point(8, 20, 0));
		send(manager, "pointermove", { ...point(5, 3, 4), screenX: 103, screenY: 104, movementX: 0, movementY: 0 });
		assert.deepEqual(moves[6], { deltaX: 3, deltaY: 4, scale: undefined, rotation: undefined });
		assert.deepEqual(events, ["activate:zoom", "activate:rotate", "deactivate:rotate", "deactivate:zoom"]);
		assert.deepEqual(centers, [
			[10, 0, 2, 3], [20 / 3, 20 / 3, 3, 4], [20 / 3, -40 / 3, 3, 4], [20 / 3, 20 / 3, 3, 4],
			[undefined, undefined, 3, 4], [10, 0, 2, 3], [3, 4, 1, 2]
		]);

	});

	it("matches a gesture binding's pointer threshold and held requirements", () => {

		const manager = new InputManager();
		manager.settings.bindings
			.bind({ type: "pinch" }, "plain")
			.bind({ type: "pinch", pointers: 3, requires: ["Ctrl"] }, "modified");

		const events = record(manager);

		send(manager, "pointerdown", point(1, 0, 0));
		send(manager, "keydown", { code: "ControlLeft" });
		send(manager, "pointerdown", point(2, 10, 0));
		send(manager, "pointerdown", point(3, 0, 10));
		send(manager, "keyup", { code: "ControlLeft" });
		send(manager, "lostpointercapture", { pointerId: 3 });
		send(manager, "pointermove", point(1, 2, 2));

		assert.deepEqual(events, [
			"activate:plain", "deactivate:plain",
			"activate:modified", "deactivate:modified",
			"activate:plain", "deactivate:plain",
			"reset"
		]);

	});

	it("switches bounded gestures as contacts cross their maximum", () => {

		const manager = new InputManager();
		manager.settings.bindings
			.bind({ type: "pinch", pointers: 2, maxPointers: 2 }, "exact-zoom", 1)
			.bind({ type: "pinch" }, "zoom")
			.bind({ type: "rotate", maxPointers: 3 }, "rotate");

		const events = record(manager);
		const third = point(3, 0, 20);
		const fourth = point(4, 20, 20);
		send(manager, "pointerdown", point(1, 0, 0));
		send(manager, "pointerdown", point(2, 20, 0));
		send(manager, "pointerdown", third);
		send(manager, "pointerdown", fourth);
		send(manager, "pointerup", fourth);
		send(manager, "pointerup", third);

		assert.deepEqual(events, [
			"activate:exact-zoom", "deactivate:exact-zoom", "activate:zoom", "activate:rotate",
			"deactivate:rotate", "activate:rotate", "deactivate:zoom", "deactivate:rotate", "activate:exact-zoom"
		]);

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
		const tap = { type: "trigger", event: "tap", pointers: 2 } as const;
		manager.settings.bindings.bind({ ...tap, exclusive: true }, "pair")
			.bind({ ...tap, count: 2 }, "double")
			.bind({ type: "pinch" }, "zoom");
		touchTap(manager, [[0, 0], [10, 0]], 0);

		const events = record(manager);
		const moves: [number | undefined, number | undefined, number | undefined, number][] = [];
		manager.addEventListener("move", ({ scale, centroidX, centroidY, gesturePointerCount }) => {

			moves.push([scale, centroidX, centroidY, gesturePointerCount]);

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

		assert.deepEqual(moves, [[undefined, undefined, undefined, 0], [1.1, 22, 0, 2]]);
		assert.deepEqual(events, ["activate:zoom", "deactivate:zoom", "activate:zoom", "deactivate:zoom", "reset"]);

	});

	it("omits scale and rotation when their reference geometry is degenerate", () => {

		const manager = new InputManager();
		const scales: (number | undefined)[] = [];
		const angles: (number | undefined)[] = [];

		manager.addEventListener("move", ({ scale, rotation }) => {

			scales.push(scale);
			angles.push(rotation);

		});

		send(manager, "pointerdown", point(1, 0, 0));
		send(manager, "pointerdown", point(2, 0, 0));
		send(manager, "pointermove", point(2, 10, 0));
		send(manager, "pointerdown", point(3, -10, 0));
		send(manager, "pointermove", point(3, -10, -5));
		send(manager, "pointermove", point(3, 0, -10));

		assert.equal(scales[0], undefined);
		assert.ok(Number.isFinite(scales[1]));
		assert.deepEqual(angles.slice(0, 2), [undefined, undefined]);
		closeTo(angles[2], Math.PI / 4);

	});

});
