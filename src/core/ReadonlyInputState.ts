import { KeyCode } from "../enums/KeyCode.js";
import { Modifier } from "../enums/Modifier.js";
import { PointerButton } from "../enums/PointerButton.js";
import { SequenceBinding } from "../settings/bindings/SequenceBinding.js";
import { Input } from "./Input.js";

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

	matchesPress(primary: Input, input: KeyCode | PointerButton): boolean;

	/**
	 * Checks whether a recorded key release ended a hold of the primary key or modifier.
	 *
	 * @param primary - The key or modifier in the binding.
	 * @param input - The physical key that was just released.
	 * @return Whether the primary input was released.
	 */

	matchesRelease(primary: KeyCode | Modifier, input: KeyCode): boolean;

	/**
	 * Checks whether a sequence completed on the most recent press.
	 *
	 * @param sequence - The sequence binding.
	 * @return Whether the sequence just completed.
	 */

	matchesSequence(sequence: SequenceBinding): boolean;

}
