import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Activates when the pointer count is within the pinch bounds.
 * While the binding matches, usable pinch updates emit a {@link ScaleEvent}.
 *
 * @group Settings
 */

export interface PinchBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "pinch";

	/**
	 * The inclusive minimum of non-mouse pointers, an integer of at least 2.
	 *
	 * @defaultValue 2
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
