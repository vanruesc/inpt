import { OrderedInputsBindingBase } from "./OrderedInputsBindingBase.js";

/**
 * Triggers on the final press of a sequence.
 * Release each input before pressing the next one. Unrelated presses and input resets clear sequence progress.
 *
 * @group Settings
 */

export interface SequenceBinding extends OrderedInputsBindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "sequence";

	/**
	 * The maximum time between presses, in milliseconds.
	 *
	 * @defaultValue 1000
	 */

	readonly maxGap?: number;

}
