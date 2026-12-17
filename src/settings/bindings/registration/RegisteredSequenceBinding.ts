import { RegisteredBinding } from "./RegisteredBinding.js";
import { defaultSequenceGap, SequenceBinding } from "../SequenceBinding.js";

/**
 * A sequence binding with its press order and effective time limit.
 *
 * @internal
 */

export class RegisteredSequenceBinding extends RegisteredBinding {

	/**
	 * Prepares a sequence declaration, retaining its input order.
	 *
	 * @param binding - The sequence declaration.
	 */

	constructor(binding: SequenceBinding) {

		const { action, kind, maxGap, priority } = binding;
		const inputs = [...binding.inputs] as const;

		super({ action, kind, inputs, maxGap: maxGap ?? defaultSequenceGap, priority }, {
			specificity: inputs.length - 1
		});

	}

}
