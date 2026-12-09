import { PointerGestureBindingBase, RegisteredPointerGestureBinding } from "./PointerGestureBindingBase.js";

/**
 * Activates when the pointer count is within the pinch bounds.
 * While the binding matches, usable pinch updates emit a {@link ScaleEvent}.
 *
 * @group Settings
 */

export interface PinchBinding extends PointerGestureBindingBase<"pinch"> {

	/**
	 * The inclusive minimum of non-mouse pointers, an integer of at least 2.
	 *
	 * @defaultValue 2
	 */

	readonly minPointers?: number;

}

/**
 * A pinch binding with bounds that require at least two pointers.
 *
 * @internal
 */

export class RegisteredPinchBinding extends RegisteredPointerGestureBinding {

	/**
	 * Prepares a pinch declaration for matching.
	 *
	 * @param binding - The pinch declaration.
	 */

	constructor(binding: PinchBinding) {

		super(binding, 2);

	}

}
