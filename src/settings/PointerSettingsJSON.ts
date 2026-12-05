import { PointerButton } from "../enums/PointerButton.js";
import { PointerLockBehavior } from "../enums/PointerLockBehavior.js";

/**
 * Serialized pointer settings.
 *
 * @group Settings
 */

export interface PointerSettingsJSON {

	/**
	 * The horizontal movement scale.
	 */

	readonly sensitivityX: number;

	/**
	 * The vertical movement scale.
	 */

	readonly sensitivityY: number;

	/**
	 * Pointer lock behaviors by button.
	 */

	readonly lockBehavior: readonly (readonly [PointerButton, PointerLockBehavior])[];

	/**
	 * The maximum tap duration in milliseconds.
	 */

	readonly tapMaxDuration: number;

	/**
	 * The maximum tap movement in CSS pixels.
	 */

	readonly tapMaxDistance: number;

	/**
	 * The maximum gap between taps and the wait for exclusive clicks, in milliseconds.
	 */

	readonly multiClickInterval: number;

}
