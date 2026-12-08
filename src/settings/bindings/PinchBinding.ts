import { PointerGestureBindingBase } from "./PointerGestureBindingBase.js";

/**
 * Activates when the pointer count is within the pinch bounds.
 * While the binding matches, usable pinch updates emit a {@link ScaleEvent}.
 *
 * @group Settings
 */

export interface PinchBinding extends PointerGestureBindingBase {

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

}
