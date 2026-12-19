import { Input } from "../../inputs/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Shared fields for ordered hold and sequence bindings.
 *
 * @typeParam TKind - The type of the binding's kind.
 * @group Settings
 */

export interface OrderedInputsBindingBase<TKind extends string = string> extends BindingBase<TKind> {

	/**
	 * At least two inputs in press order.
	 */

	readonly inputs: readonly [Input, Input, ...Input[]];

}
