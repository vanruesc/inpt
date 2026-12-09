import { ClickTapBindingBase, getClickTapOptions } from "./ClickTapBindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * Triggers on a completed primary mouse click.
 * The click count comes from the browser's native click sequence.
 *
 * @group Settings
 */

export type ClickBinding = ClickTapBindingBase<"click">;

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
