import type { PhysicalInput } from "../inputs/PhysicalInput.js";
import type { HandledInputEvent } from "./HandledInputEvent.js";
import type { PointerStateEvent } from "./PointerStateEvent.js";

/**
 * A physical control press or release.
 *
 * @typeParam TEventType - The transition. Defaults to either a press or a release.
 * @group Events
 */

export interface DigitalInputEvent<TEventType extends "press" | "release" = "press" | "release">
	extends HandledInputEvent<TEventType> {

	/**
	 * The physical input involved in this event.
	 */

	readonly input: PhysicalInput;

	/**
	 * The timestamp in milliseconds, if supplied by the source.
	 */

	readonly timeStamp?: number;

	/**
	 * Contact state that must be applied together with a pointer button transition.
	 *
	 * @internal
	 */

	readonly pointerState?: PointerStateEvent;

}
