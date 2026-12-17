import type { PinchBinding } from "../PinchBinding.js";
import { RegisteredPointerGestureBinding } from "./RegisteredPointerGestureBinding.js";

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
