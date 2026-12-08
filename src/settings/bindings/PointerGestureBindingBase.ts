import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Shared fields for pinch and rotate bindings.
 *
 * @group Settings
 */

export interface PointerGestureBindingBase extends BindingBase {

	/**
	 * The inclusive maximum number of non-mouse pointers, an integer at least as large as the minimum.
	 * Omit for no upper bound.
	 */

	readonly maxPointers?: number;

	/**
	 * Additional inputs that must be held.
	 */

	readonly requires?: readonly Input[];

}
