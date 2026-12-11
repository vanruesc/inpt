import { PointerButton } from "../core/enums/PointerButton.js";
import { PointerLockBehavior } from "../settings/PointerLockBehavior.js";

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
	 * The maximum time from the first press to the final release of a tap, in milliseconds.
	 */

	readonly tapMaxDuration: number;

	/**
	 * The maximum distance from each tap contact's start and between consecutive release centroids, in CSS pixels.
	 */

	readonly tapMaxDistance: number;

	/**
	 * The maximum gap between taps and the wait for exclusive clicks, in milliseconds.
	 */

	readonly multiClickInterval: number;

}
