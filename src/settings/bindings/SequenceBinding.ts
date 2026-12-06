import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Triggers on the final press of a sequence.
 * Unrelated presses and input resets clear sequence progress.
 *
 * @group Settings
 */

export interface SequenceBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "sequence";

	/**
	 * The inputs in press order. Release each input before pressing the next one.
	 */

	readonly inputs: readonly [Input, Input, ...Input[]];

	/**
	 * The maximum time between presses, in milliseconds.
	 *
	 * @defaultValue 1000
	 */

	readonly maxGap?: number;

}
