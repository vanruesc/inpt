import { getClickTapOptions } from "../ClickTapBindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";
import type { TapBinding } from "../TapBinding.js";

/**
 * A tap binding with a validated contact count.
 *
 * @internal
 */

export class RegisteredTapBinding extends RegisteredBinding {

	/**
	 * Prepares a tap declaration for matching.
	 *
	 * @param binding - The tap declaration.
	 * @throws {RangeError} If the contact count is invalid.
	 */

	constructor(binding: TapBinding) {

		const { action, kind, pointers = 1, priority } = binding;

		if(!Number.isSafeInteger(pointers) || pointers < 1) {

			throw new RangeError("tap requires a positive integer pointer count");

		}

		const { count, exclusive } = getClickTapOptions(binding);
		const requires = RegisteredBinding.normalizeRequirements(binding.requires);

		super({ action, kind, count, pointers, exclusive, requires, priority });

	}

}
