import type { Event } from "synthetic-event";
import type { AnalogInputEvent } from "../events/AnalogInputEvent.js";
import type { ContextMenuInputEvent } from "../events/ContextMenuInputEvent.js";
import type { DigitalInputEvent } from "../events/DigitalInputEvent.js";
import type { PointerGestureInputEvent } from "../events/PointerGestureInputEvent.js";
import type { PointerMovementInputEvent } from "../events/PointerMovementInputEvent.js";
import type { PointerStateEvent } from "../events/PointerStateEvent.js";
import type { WheelInputEvent } from "../events/WheelInputEvent.js";

/**
 * Input and reset events dispatched synchronously by an input source.
 *
 * @group Input Sources
 */

export interface InputSourceEventMap {

	/**
	 * A control was pressed.
	 */

	press: DigitalInputEvent<"press">;

	/**
	 * A control was released.
	 */

	release: DigitalInputEvent<"release">;

	/**
	 * Clears this source's holds and interrupts its sequences without triggering release bindings.
	 */

	cancel: Event<"cancel">;

	/**
	 * Requests a manager-wide reset when an interruption makes pending input unreliable.
	 * Clears holds and pending sequences and gestures across all sources.
	 */

	reset: Event<"reset">;

	/**
	 * Reports a normalized analog sample.
	 */

	analog: AnalogInputEvent;

	/**
	 * Reports a wheel sample.
	 */

	wheel: WheelInputEvent;

	/**
	 * Reports a native context menu request.
	 *
	 * @internal
	 */

	contextmenu: ContextMenuInputEvent;

	/**
	 * Reports a change in contact state.
	 *
	 * @internal
	 */

	pointerstate: PointerStateEvent;

	/**
	 * Reports movement and its associated gesture measurements.
	 *
	 * @internal
	 */

	pointermove: PointerMovementInputEvent;

	/**
	 * Reports a completed click or tap.
	 *
	 * @internal
	 */

	pointergesture: PointerGestureInputEvent;

}
