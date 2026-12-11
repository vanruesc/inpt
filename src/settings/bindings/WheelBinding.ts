import { Input } from "../../core/Input.js";
import { WheelRotation } from "../../core/enums/WheelRotation.js";
import { BindingBase } from "./BindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * Triggers when the wheel scrolls in the configured direction.
 * On diagonal scrolls, a nonzero vertical delta takes precedence.
 *
 * @group Settings
 */

export interface WheelBinding extends BindingBase<"wheel"> {

	/**
	 * The direction of the wheel rotation.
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
	 */

	constructor(binding: WheelBinding) {

		const { action, kind, rotation, priority } = binding;
		const requires = RegisteredBinding.normalizeRequirements(binding.requires);

		super({ action, kind, rotation, requires, priority });

	}

}
