import type { Input } from "../../inputs/Input.js";
import type { BindingBase } from "./BindingBase.js";

/**
 * Shared fields for pinch and rotate bindings.
 *
 * @typeParam TKind - The type of the binding's kind.
 * @group Settings
 */

export interface PointerGestureBindingBase<TKind extends string = string> extends BindingBase<TKind> {

	/**
	 * The inclusive maximum number of non-mouse pointers, an integer at least as large as the minimum.
	 *
	 * Omit for no upper bound.
	 */

	readonly maxPointers?: number;

	/**
	 * Additional inputs that must be held.
	 */

	readonly requires?: readonly Input[];

}
