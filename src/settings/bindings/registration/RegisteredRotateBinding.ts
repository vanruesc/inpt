import type { RotateBinding } from "../RotateBinding.js";
import { RegisteredPointerGestureBinding } from "./RegisteredPointerGestureBinding.js";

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
