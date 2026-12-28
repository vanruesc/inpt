import type { PointerGestureBindingBase } from "./PointerGestureBindingBase.js";

/**
 * Activates when the pointer count is within the rotation bounds.
 * While the binding matches, usable rotation updates emit a {@link RotateActionEvent}.
 *
 * @group Settings
 */

export interface RotateBinding extends PointerGestureBindingBase<"rotate"> {

	/**
	 * The inclusive minimum of non-mouse pointers, an integer of at least 3.
	 *
	 * @defaultValue 3
	 */

	readonly minPointers?: number;

}
