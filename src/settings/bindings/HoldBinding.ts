import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Activates while the primary input and its requirements are held.
 *
 * @group Settings
 */

export interface HoldBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "hold";

	/**
	 * The primary key or pointer button.
	 */

	readonly input: Input;

	/**
	 * Additional inputs that must be held.
	 */

	readonly requires?: readonly Input[];

}
