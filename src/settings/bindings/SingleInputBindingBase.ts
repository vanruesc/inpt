import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Shared fields for hold and press bindings.
 *
 * @typeParam TKind - The type of the binding's kind.
 * @group Settings
 */

export interface SingleInputBindingBase<TKind extends string = string> extends BindingBase<TKind> {

	/**
	 * The primary key, modifier, or pointer button.
	 */

	readonly input: Input;

	/**
	 * Additional inputs that must be held to match.
	 */

	readonly requires?: readonly Input[];

}
