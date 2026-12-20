import { Event } from "synthetic-event";
import { ActionEvent } from "../events/ActionEvent.js";
import type { AnalogEvent } from "../events/AnalogEvent.js";
import { MovementEvent } from "../events/MovementEvent.js";
import { RotateEvent } from "../events/RotateEvent.js";
import { ScaleEvent } from "../events/ScaleEvent.js";
import type { WheelEvent } from "../events/WheelEvent.js";

/**
 * Events emitted by the input manager.
 *
 * When an input change switches held actions, deactivation events precede activation events.
 * The manager reuses `move`, `scale`, and `rotate` event objects. Copy any values you need after your listener returns.
 * Dispatching a pointer move synchronously inside a listener can also overwrite the current event's values.
 *
 * @group Core
 */

export interface InputManagerEventMap {

	/**
	 * Fires when the first held binding for an action becomes active.
	 */

	activate: ActionEvent<"activate">;

	/**
	 * Fires when the last active binding for an action ends.
	 */

	deactivate: ActionEvent<"deactivate">;

	/**
	 * Indicates that a press, release, sequence, click, or tap action fired.
	 */

	trigger: ActionEvent<"trigger">;

	/**
	 * A bound gamepad control changed value or returned to neutral. Losing a binding or clearing a source also
	 * sends a neutral value for any action the control was contributing to.
	 */

	analog: AnalogEvent;

	/**
	 * A pointer movement change.
	 */

	move: MovementEvent;

	/**
	 * Fires with signed deltas when a wheel binding matches.
	 */

	wheel: WheelEvent;

	/**
	 * Fires after movement when a pinch binding matches and its scale factor is available.
	 */

	scale: ScaleEvent;

	/**
	 * Fires after movement when a rotate binding matches and its rotation delta is available.
	 */

	rotate: RotateEvent;

	/**
	 * Fires after active actions end and the manager clears held inputs, sequences, and pending gestures.
	 * Loss of focus, pointer interruption, and disabling the manager can cause a reset.
	 */

	reset: Event<"reset">;

}
