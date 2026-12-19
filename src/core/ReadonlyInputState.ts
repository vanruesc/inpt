import { KeyCode } from "../inputs/enums/KeyCode.js";
import { Modifier } from "../inputs/enums/Modifier.js";
import { GamepadInput } from "../inputs/GamepadInput.js";
import { Input } from "../inputs/Input.js";
import { PhysicalInput } from "../inputs/PhysicalInput.js";
import { SequenceBinding } from "../settings/bindings/SequenceBinding.js";

/**
 * Queries the current input state for binding matches.
 *
 * @internal
 */

export interface ReadonlyInputState {

	/**
	 * The number of non-mouse pointers eligible for gestures.
	 */

	readonly activePointerCount: number;

	/**
	 * Checks whether input requirements are held, optionally in increasing press order.
	 *
	 * @param inputs - The required inputs.
	 * @param ordered - Whether to compare their press order.
	 * @return Whether every requirement is satisfied.
	 */

	matches(inputs: readonly Input[], ordered?: boolean): boolean;

	/**
	 * Checks whether a fresh physical press matches a primary input.
	 *
	 * @param primary - The required primary input.
	 * @param input - The physical input that was pressed.
	 * @return Whether this press started a hold of the primary input.
	 */

	matchesPress(primary: Input, input: PhysicalInput): boolean;

	/**
	 * Checks whether a release ended a hold of the primary input.
	 *
	 * @param primary - The key, modifier, or source control in the binding.
	 * @param input - The key or source control that was just released.
	 * @return Whether the primary input was released.
	 */

	matchesRelease(primary: KeyCode | Modifier | GamepadInput, input: KeyCode | GamepadInput): boolean;

	/**
	 * Checks whether a sequence completed on the most recent press.
	 *
	 * @param sequence - The sequence binding.
	 * @return Whether the sequence just completed.
	 */

	matchesSequence(sequence: SequenceBinding): boolean;

}
