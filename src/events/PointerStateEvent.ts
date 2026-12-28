import type { Event } from "synthetic-event";
import type { PointerGestureInputEvent } from "./PointerGestureInputEvent.js";

/**
 * A contact or lock change, optionally carried with a logical button event.
 *
 * @internal
 */

export interface PointerStateEvent extends Event<"pointerstate"> {

	/**
	 * The current count of contacts eligible for gestures.
	 */

	readonly count: number;

	/**
	 * A tap completed by this transition, or `null` if no tap completed.
	 */

	readonly tap: PointerGestureInputEvent | null;

	/**
	 * The contact count of pending taps to cancel. Zero cancels all taps. `null` keeps pending taps.
	 */

	readonly cancelTaps: number | null;

}
