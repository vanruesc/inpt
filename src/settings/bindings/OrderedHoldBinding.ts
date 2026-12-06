import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Activates after the inputs are pressed in order and while they all remain held.
 * Unrelated presses can occur between the required inputs.
 *
 * @group Settings
 */

export interface OrderedHoldBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "orderedHold";

	/**
	 * The inputs in press order. The last input is the primary one.
	 */

	readonly inputs: readonly [Input, Input, ...Input[]];

}
