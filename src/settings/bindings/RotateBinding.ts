import { PointerGestureBindingBase, RegisteredPointerGestureBinding } from "./PointerGestureBindingBase.js";

/**
 * Activates when the pointer count is within the rotation bounds.
 * While the binding matches, usable rotation updates emit a {@link RotateEvent}.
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

/**
 * A rotate binding with bounds that require at least three pointers.
 *
 * @internal
 */

export class RegisteredRotateBinding extends RegisteredPointerGestureBinding {

	/**
	 * Prepares a rotate declaration for matching.
	 *
	 * @param binding - The rotate declaration.
	 */

	constructor(binding: RotateBinding) {

		super(binding, 3);

	}

}
