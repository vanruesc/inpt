import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Triggers on a fresh press of the primary input.
 *
 * @group Settings
 */

export interface PressBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "press";

	/**
	 * The primary key or pointer button.
	 */

	readonly input: Input;

	/**
	 * Inputs that must already be held when the primary input goes down.
	 */

	readonly requires?: readonly Input[];

}
