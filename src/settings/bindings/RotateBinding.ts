import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Activates when the pointer count is within the rotation bounds.
 * While the binding matches, usable rotation updates emit a {@link RotateEvent}.
 *
 * @group Settings
 */

export interface RotateBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "rotate";

	/**
	 * The inclusive minimum of non-mouse pointers, an integer of at least 3.
	 *
	 * @defaultValue 3
	 */

	readonly minPointers?: number;

	/**
	 * The inclusive maximum, an integer at least as large as the minimum. Omit for no upper bound.
	 */

	readonly maxPointers?: number;

	/**
	 * Additional inputs that must be held.
	 */

	readonly requires?: readonly Input[];

}
