import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Triggers on a completed touch or pen tap.
 *
 * @group Settings
 */

export interface TapBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "tap";

	/**
	 * The number of consecutive taps.
	 *
	 * @defaultValue 1
	 */

	readonly count?: number;

	/**
	 * The exact number of simultaneous contacts in a tap.
	 *
	 * @defaultValue 1
	 */

	readonly pointers?: number;

	/**
	 * Waits for possible higher counts before triggering the action.
	 *
	 * @defaultValue false
	 */

	readonly exclusive?: boolean;

	/**
	 * Inputs that must be held when the tap completes.
	 */

	readonly requires?: readonly Input[];

}
