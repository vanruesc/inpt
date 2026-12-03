import { Event } from "synthetic-event";
import { ActionEvent } from "../events/ActionEvent.js";
import { MovementEvent } from "../events/MovementEvent.js";

/**
 * Events emitted by the input manager.
 *
 * @group Core
 */

export interface InputManagerEventMap {

	/**
	 * Indicates that a specific action was activated.
	 */

	activate: ActionEvent<"activate">;

	/**
	 * Indicates that a specific action was deactivated.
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
	 * Signals that the input state has been reset.
	 */

	reset: Event<"reset">;

}
