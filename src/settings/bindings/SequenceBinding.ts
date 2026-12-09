import { OrderedInputsBindingBase } from "./OrderedInputsBindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * The default maximum time between sequence presses, in milliseconds.
 *
 * @internal
 */

export const defaultSequenceGap = 1000;

/**
 * Triggers on the final press of a sequence.
 * Release each input before pressing the next one. Unrelated presses and input resets clear sequence progress.
 *
 * @group Settings
 */

export interface SequenceBinding extends OrderedInputsBindingBase<"sequence"> {

	/**
	 * The maximum time between presses, in milliseconds.
	 *
	 * @defaultValue 1000
	 */

	readonly maxGap?: number;

}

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
