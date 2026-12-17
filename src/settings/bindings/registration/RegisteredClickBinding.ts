import type { ClickBinding } from "../ClickBinding.js";
import { getClickTapOptions } from "../ClickTapBindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * A click binding with its matching defaults applied.
 *
 * @internal
 */

export class RegisteredClickBinding extends RegisteredBinding {

	/**
	 * Prepares a click declaration for matching.
	 *
	 * @param binding - The click declaration.
	 */

	constructor(binding: ClickBinding) {

		const { action, kind, priority } = binding;
		const { count, exclusive } = getClickTapOptions(binding);
		const requires = RegisteredBinding.normalizeRequirements(binding.requires);

		super({ action, kind, count, exclusive, requires, priority });

	}

}
