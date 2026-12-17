import type { OrderedInputsBindingBase } from "./OrderedInputsBindingBase.js";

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
