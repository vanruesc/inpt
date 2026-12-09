import { RegisteredBinding } from "./RegisteredBinding.js";
import { SingleInputBindingBase } from "./SingleInputBindingBase.js";

/**
 * Triggers on a fresh press of the primary input.
 * Required inputs must already be held when the primary input goes down.
 *
 * @group Settings
 */

export type PressBinding = SingleInputBindingBase<"press">;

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
