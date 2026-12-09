import { OrderedInputsBindingBase } from "./OrderedInputsBindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * Activates after the inputs are pressed in order and while they all remain held.
 * The last input is the primary one. Unrelated presses can occur between the required inputs.
 *
 * @group Settings
 */

export type OrderedHoldBinding = OrderedInputsBindingBase<"orderedHold">;

/**
 * An ordered hold binding whose final input is its primary input.
 *
 * @internal
 */

export class RegisteredOrderedHoldBinding extends RegisteredBinding {

	/**
	 * Prepares an ordered hold declaration, retaining its input order.
	 *
	 * @param binding - The ordered hold declaration.
	 */

	constructor(binding: OrderedHoldBinding) {

		const { action, kind, priority } = binding;
		const inputs = [...binding.inputs] as const;

		super({ action, kind, inputs, priority }, {
			held: inputs,
			primary: inputs.at(-1) ?? null,
			specificity: inputs.length - 1
		});

	}

}
