import { PointerGestureBindingBase } from "./PointerGestureBindingBase.js";

/**
 * Activates when the pointer count is within the rotation bounds.
 * While the binding matches, usable rotation updates emit a {@link RotateEvent}.
 *
 * @group Settings
 */

export interface RotateBinding extends PointerGestureBindingBase {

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

}
