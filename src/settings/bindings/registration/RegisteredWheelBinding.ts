import { RegisteredBinding } from "./RegisteredBinding.js";
import type { WheelBinding } from "../WheelBinding.js";

/**
 * A wheel binding with normalized held requirements.
 *
 * @internal
 */

export class RegisteredWheelBinding extends RegisteredBinding {

	/**
	 * Prepares a wheel declaration for matching.
	 *
	 * @param binding - The wheel declaration.
	 * @throws {TypeError} If the scroll direction is invalid.
	 */

	constructor(binding: WheelBinding) {

		const { action, kind, rotation, priority } = binding;

		if(rotation !== "up" && rotation !== "down" && rotation !== "left" && rotation !== "right") {

			throw new TypeError("Invalid wheel rotation");

		}

		const requires = RegisteredBinding.normalizeRequirements(binding.requires);
		super({ action, kind, rotation, requires, priority });

	}

}
