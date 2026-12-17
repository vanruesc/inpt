import type { OrderedHoldBinding } from "../OrderedHoldBinding.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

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
