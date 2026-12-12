import { Input } from "../../core/Input.js";
import { RegisteredBinding } from "./RegisteredBinding.js";
import { SingleInputBindingBase } from "./SingleInputBindingBase.js";

/**
 * Activates while the primary input and its requirements are held in any order.
 * Pressing or releasing a required input can switch the matching action during a hold.
 *
 * @typeParam TInput - The primary control type.
 * @group Settings
 */

export type HoldBinding<TInput extends Input = Input> = SingleInputBindingBase<"hold", TInput>;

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
