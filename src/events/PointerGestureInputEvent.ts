import type { GestureChannel } from "../sources/pointer/GestureChannel.js";
import type { HandledInputEvent } from "./HandledInputEvent.js";

/**
 * A completed native click or recognized touch or pen tap.
 *
 * @internal
 */

export interface PointerGestureInputEvent extends HandledInputEvent<"pointergesture"> {

	/**
	 * The gesture series that produced this event.
	 */

	readonly channel: GestureChannel;

	/**
	 * The native click detail or the number of taps in the current series.
	 */

	readonly count: number;

	/**
	 * The number of contacts that completed the gesture.
	 */

	readonly pointers: number;

}
