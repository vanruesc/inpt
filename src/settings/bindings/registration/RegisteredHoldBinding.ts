import type { HoldBinding } from "../HoldBinding.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * A hold binding with its primary input included in the held inputs.
 *
 * @internal
 */

export class RegisteredHoldBinding extends RegisteredBinding {

	/**
	 * Prepares a hold declaration for matching.
	 *
	 * @param binding - The hold declaration.
	 */

	constructor(binding: HoldBinding) {

		const { action, kind, input, priority } = binding;
		const requires = RegisteredBinding.normalizeRequirements(binding.requires);
		const held = [input, ...requires.filter(value => value !== input)];

		super({ action, kind, input, requires, priority }, {
			held,
			primary: input ?? null,
			specificity: held.length - 1
		});

	}

}
