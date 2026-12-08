import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Shared fields for hold and press bindings.
 *
 * @group Settings
 */

export interface SingleInputBindingBase extends BindingBase {

	/**
	 * The primary key, modifier, or pointer button.
	 */

	readonly input: Input;

	/**
	 * Additional inputs that must be held to match.
	 */

	readonly requires?: readonly Input[];

}
