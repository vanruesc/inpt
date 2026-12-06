import { Event } from "synthetic-event";
import { ActionEvent } from "../events/ActionEvent.js";
import { MovementEvent } from "../events/MovementEvent.js";

/**
 * Events emitted by the input manager.
 *
 * When an input change switches held actions, deactivation events precede activation events.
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
	 * Indicates that a one-shot action fired.
	 */

	trigger: ActionEvent<"trigger">;

	/**
	 * A pointer movement change.
	 */

	move: MovementEvent;

	/**
	 * Fires after active actions end and the manager clears held inputs, sequences, and pending gestures.
	 * Edits to current bindings, loss of focus, and disabling the manager can cause a reset.
	 */

	reset: Event<"reset">;

}
