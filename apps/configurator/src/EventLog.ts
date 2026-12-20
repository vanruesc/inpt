import { WheelDeltaMode } from "inpt";
import type { InputManagerEventMap } from "inpt";

/**
 * The event types shown by the inspector, in filter order.
 */

export const inputEventTypes = [
	"trigger",
	"activate",
	"deactivate",
	"analog",
	"move",
	"wheel",
	"scale",
	"rotate",
	"reset"
] as const;

/**
 * An event name from the InputManager.
 */

export type InputEventType = keyof InputManagerEventMap;

/**
 * Any event dispatched by the InputManager.
 */

export type InputEvent = InputManagerEventMap[InputEventType];

/**
 * A captured event, independent of the manager's reusable event objects.
 */

export interface EventLogEntry {

	/**
	 * The one-based dispatch order, which continues after clearing the log.
	 */

	readonly sequence: number;

	/**
	 * The elapsed time in milliseconds at dispatch.
	 */

	readonly elapsed: number;

	/**
	 * The event type used for filtering.
	 */

	readonly type: InputEventType;

	/**
	 * Event text or individual movement metrics, which wrap as separate units.
	 */

	readonly details: string | readonly string[];

}

/**
 * Formats a payload while its event object still describes the current dispatch.
 *
 * @param event - The event received from the manager.
 * @return The payload text or the movement metrics in display order.
 */

function describeEvent(event: InputEvent): EventLogEntry["details"] {

	switch(event.type) {

		case "activate":
		case "deactivate":
		case "trigger": {

			return JSON.stringify(event.action);

		}

		case "analog": {

			const { action, input, value } = event;
			return typeof value === "number" ? [JSON.stringify(action), input, `value=${value.toFixed(4)}`] :
				[JSON.stringify(action), input, `x=${value.x.toFixed(4)}`, `y=${value.y.toFixed(4)}`];

		}

		case "wheel": {

			const { action, deltaX, deltaY, deltaMode } = event;
			const unit = WheelDeltaMode[deltaMode]?.toLowerCase() ?? String(deltaMode);
			return [JSON.stringify(action), `Δx=${deltaX.toFixed(2)}`, `Δy=${deltaY.toFixed(2)}`, `unit=${unit}`];

		}

		case "move": {

			const { x, y, deltaX, deltaY, pointerCount, gesturePointerCount, centroidX, centroidY } = event;

			const metrics = [
				`x=${x.toFixed(2)}`, `y=${y.toFixed(2)}`,
				`Δx=${deltaX.toFixed(2)}`, `Δy=${deltaY.toFixed(2)}`,
				`pointers=${pointerCount}`, `gesture pointers=${gesturePointerCount}`
			];

			if(centroidX !== undefined && centroidY !== undefined) {

				metrics.push(`centroid=(${centroidX.toFixed(2)}, ${centroidY.toFixed(2)})`);

			}

			return metrics;

		}

		case "scale": {

			return `${JSON.stringify(event.action)}  ×${event.scale.toFixed(4)}`;

		}

		case "rotate": {

			return `${JSON.stringify(event.action)}  ${event.rotation.toFixed(4)} rad`;

		}

		case "reset": {

			return "Cleared input state";

		}

	}

	throw new TypeError("Unsupported input event");

}

/**
 * A ring buffer that retains the most recent manager events in dispatch order.
 */

export class EventLog {

	/**
	 * Storage indexed by sequence number modulo the capacity.
	 */

	private readonly buffer: (EventLogEntry | null)[];

	/**
	 * The number of retained events.
	 */

	private length: number;

	/**
	 * The sequence to assign to the next dispatch.
	 */

	private nextSequence: number;

	/**
	 * Creates an empty log.
	 *
	 * @param capacity - The positive number of events to retain.
	 */

	constructor(capacity: number) {

		this.buffer = new Array<EventLogEntry | null>(capacity).fill(null);
		this.length = 0;
		this.nextSequence = 1;

	}

	/**
	 * The maximum number of retained events.
	 */

	get capacity(): number {

		return this.buffer.length;

	}

	/**
	 * The current number of retained events.
	 */

	get size(): number {

		return this.length;

	}

	/**
	 * The oldest retained sequence, or the next sequence when the log is empty.
	 */

	get firstSequence(): number {

		return this.nextSequence - this.length;

	}

	/**
	 * Captures an event immediately and overwrites the oldest entry if the log is full.
	 *
	 * @param event - The event received from the manager.
	 * @param elapsed - The elapsed time in milliseconds.
	 */

	append(event: InputEvent, elapsed: number): void {

		const sequence = this.nextSequence++;

		this.buffer[(sequence - 1) % this.capacity] = {
			sequence,
			elapsed,
			type: event.type,
			details: describeEvent(event)
		};

		this.length = Math.min(this.length + 1, this.capacity);

	}

	/**
	 * Visits retained entries newer than a previously rendered sequence.
	 *
	 * @param sequence - The last sequence to skip. Defaults to zero to visit all retained entries.
	 * @return The available entries in dispatch order.
	 */

	*entriesAfter(sequence = 0): IterableIterator<EventLogEntry> {

		for(let index = Math.max(this.firstSequence, sequence + 1); index < this.nextSequence; ++index) {

			// Only sequences in the retained range have storage here.
			yield this.buffer[(index - 1) % this.capacity]!;

		}

	}

	/**
	 * Drops the history and releases references to all stored payloads.
	 */

	clear(): void {

		this.buffer.fill(null);
		this.length = 0;

	}

}
