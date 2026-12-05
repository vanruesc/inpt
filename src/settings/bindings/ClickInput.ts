import { Input } from "../../core/Input.js";
import { ClickTriggerEvent } from "../../enums/ClickTriggerEvent.js";

/**
 * A trigger that fires on a completed primary mouse click or touch/pen tap.
 *
 * @group Settings
 */

export interface ClickInput {

	/**
	 * The binding type.
	 */

	readonly type: "trigger";

	/**
	 * The triggering event.
	 */

	readonly event: ClickTriggerEvent;

	/**
	 * The required number of consecutive clicks or taps.
	 *
	 * @defaultValue 1
	 */

	readonly count?: number;

	/**
	 * The exact number of simultaneous contacts required for a tap. Applies only to taps.
	 *
	 * @defaultValue 1
	 */

	readonly pointers?: number;

	/**
	 * Waits for possible higher counts before triggering this action.
	 *
	 * @defaultValue false
	 */

	readonly exclusive?: boolean;

	/**
	 * Inputs that must be held when the gesture completes.
	 */

	readonly requires?: readonly Input[];

}
