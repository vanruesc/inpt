import { WheelRotation } from "../../core/enums/WheelRotation.js";
import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * Triggers when the wheel scrolls in the configured direction.
 * Diagonal scrolls match the vertical and horizontal directions independently, in that order.
 * If both directions match the same action, it fires once. A match consumes the entire wheel event.
 *
 * @group Settings
 */

export interface WheelBinding extends BindingBase<"wheel"> {

	/**
	 * The scroll direction. Registration and JSON loading reject values outside these four directions.
	 */

	readonly rotation: WheelRotation;

	/**
	 * Inputs that must be held when the wheel rotates.
	 */

	readonly requires?: readonly Input[];

}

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
