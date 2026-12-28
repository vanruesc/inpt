import type { Event } from "synthetic-event";

/**
 * An input event that can be consumed during dispatch.
 *
 * @typeParam TEventType - The event name.
 * @group Events
 */

export interface HandledInputEvent<TEventType extends string> extends Event<TEventType> {

	/**
	 * Whether the manager consumed the input during dispatch.
	 */

	handled?: boolean;

}
