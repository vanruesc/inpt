import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Activates when the pointer count is within the pinch bounds.
 *
 * @group Settings
 */

export interface PinchBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "pinch";

	/**
	 * The minimum number of non-mouse pointers, at least 2.
	 *
	 * @defaultValue 2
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
