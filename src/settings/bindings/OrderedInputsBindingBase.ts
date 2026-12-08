import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Shared fields for ordered hold and sequence bindings.
 *
 * @group Settings
 */

export interface OrderedInputsBindingBase extends BindingBase {

	/**
	 * At least two inputs in press order.
	 */

	readonly inputs: readonly [Input, Input, ...Input[]];

}
