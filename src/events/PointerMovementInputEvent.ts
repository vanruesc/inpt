import type { Event } from "synthetic-event";
import type { MovementEvent } from "./MovementEvent.js";

/**
 * A pointer movement sample and the gesture measurements derived from it.
 *
 * @internal
 */

export interface PointerMovementInputEvent extends Event<"pointermove"> {

	/**
	 * The movement sample to publish.
	 */

	readonly movement: MovementEvent;

	/**
	 * The pinch scale factor, or `null` when unavailable.
	 */

	readonly scale: number | null;

	/**
	 * The rotation delta in radians, or `null` when unavailable.
	 */

	readonly rotation: number | null;

}
