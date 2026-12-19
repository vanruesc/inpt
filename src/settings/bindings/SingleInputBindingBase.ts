import { Input } from "../../inputs/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Shared fields for hold and press bindings.
 *
 * @typeParam TKind - The type of the binding's kind.
 * @typeParam TInput - The primary control type.
 * @group Settings
 */

export interface SingleInputBindingBase<TKind extends string = string, TInput extends Input = Input>
	extends BindingBase<TKind> {

	/**
	 * The primary control.
	 */

	readonly input: TInput;

	/**
	 * Additional inputs that must be held to match.
	 */

	readonly requires?: readonly Input[];

}
