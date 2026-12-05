import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Triggers on a completed primary mouse click.
 *
 * @group Settings
 */

export interface ClickBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "click";

	/**
	 * The number of consecutive clicks.
	 *
	 * @defaultValue 1
	 */

	readonly count?: number;

	/**
	 * Waits for possible higher counts before triggering the action.
	 *
	 * @defaultValue false
	 */

	readonly exclusive?: boolean;

	/**
	 * Inputs that must be held when the click completes.
	 */

	readonly requires?: readonly Input[];

}
