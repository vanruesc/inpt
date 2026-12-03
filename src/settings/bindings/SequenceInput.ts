import { Input } from "../../core/Input.js";

/**
 * A trigger that fires on the final press of a released-step sequence.
 *
 * @group Settings
 */

export interface SequenceInput {

	/**
	 * The binding type.
	 */

	readonly type: "trigger";

	/**
	 * The triggering event.
	 */

	readonly event: "sequence";

	/**
	 * The inputs to press in order, releasing each before pressing the next.
	 */

	readonly inputs: readonly [Input, Input, ...Input[]];

	/**
	 * The maximum time between presses, in milliseconds.
	 *
	 * @defaultValue 1000
	 */

	readonly maxGap?: number;

}
