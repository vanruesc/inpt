import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MovementEvent, RotateActionEvent, ScaleActionEvent } from "inpt";
import { EventLog } from "../../src/EventLog.ts";

describe("Configurator event log", () => {

	it("retains the newest events in dispatch order after wrapping", () => {

		const log = new EventLog(3);

		for(let index = 1; index <= 8; ++index) {

			log.append({ type: "trigger", action: String(index) }, index / 2);

		}

		assert.equal(log.size, 3);
		assert.equal(log.firstSequence, 6);

		assert.deepEqual(Array.from(log.entriesAfter(), entry => [entry.sequence, entry.elapsed]), [
			[6, 3], [7, 3.5], [8, 4]
		]);

		assert.deepEqual(Array.from(log.entriesAfter(7), entry => entry.details), ["\"8\""]);

	});

	it("captures reused event payloads before later dispatches can change them", () => {

		const log = new EventLog(3);
		const move: MovementEvent = {
			type: "move",
			pointerCount: 2,
			gesturePointerCount: 2,
			x: 8,
			y: 7,
			deltaX: 2,
			deltaY: -1,
			centroidX: 20,
			centroidY: 30
		};

		const scale: ScaleActionEvent = { type: "scale", action: "pinch", scale: 1.25 };
		const rotate: RotateActionEvent = { type: "rotate", action: "rotate", rotation: -0.5 };
		log.append(move, 1);
		log.append(scale, 2);
		log.append(rotate, 3);
		move.deltaX = 0;
		move.centroidX = 25;
		scale.scale = 1;
		rotate.rotation = 0;

		assert.deepEqual(Array.from(log.entriesAfter(), entry => entry.details), [
			["x=8.00", "y=7.00", "Δx=2.00", "Δy=-1.00", "pointers=2", "gesture pointers=2", "centroid=(20.00, 30.00)"],
			"\"pinch\"  ×1.2500",
			"\"rotate\"  -0.5000 rad"
		]);

	});

	it("clears history and continues assigning sequence numbers", () => {

		const log = new EventLog(2);
		log.append({ type: "activate", action: "drag" }, 0);
		log.append({ type: "deactivate", action: "drag" }, 1);
		log.clear();

		assert.equal(log.size, 0);
		assert.deepEqual(Array.from(log.entriesAfter()), []);

		log.append({ type: "reset" }, 2);

		assert.deepEqual(Array.from(log.entriesAfter()), [
			{ sequence: 3, elapsed: 2, type: "reset", details: "Cleared input state" }
		]);

	});

});
