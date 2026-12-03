import { Input } from "../../core/Input.js";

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

	readonly event: "click" | "tap";

	/**
	 * The required number of consecutive clicks or taps.
	 *
	 * @defaultValue 1
	 */

	readonly count?: number;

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
