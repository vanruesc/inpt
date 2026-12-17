import type { PressBinding } from "../PressBinding.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * A press binding with normalized held requirements.
 *
 * @internal
 */

export class RegisteredPressBinding extends RegisteredBinding {

	/**
	 * Prepares a press declaration for matching.
	 *
	 * @param binding - The press declaration.
	 */

	constructor(binding: PressBinding) {

		const { action, kind, input, priority } = binding;
		const requires = RegisteredBinding.normalizeRequirements(binding.requires);

		super({ action, kind, input, requires, priority });

	}

}
