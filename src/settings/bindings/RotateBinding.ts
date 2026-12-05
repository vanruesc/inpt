import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Activates when the pointer count is within the rotation bounds.
 *
 * @group Settings
 */

export interface RotateBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "rotate";

	/**
	 * The minimum number of non-mouse pointers, at least 3.
	 *
	 * @defaultValue 3
	 */

	readonly minPointers?: number;

	/**
	 * The maximum number of non-mouse pointers. Omit for no upper bound.
	 */

	readonly maxPointers?: number;

	/**
	 * Additional inputs that must be held.
	 */

	readonly requires?: readonly Input[];

}
