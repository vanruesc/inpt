/**
 * An absolute stick position in the range from -1 to 1 on each axis.
 *
 * @group Events
 */

export interface GamepadStickValue {

	/**
	 * The horizontal position, positive to the right.
	 */

	readonly x: number;

	/**
	 * The vertical position, positive down.
	 */

	readonly y: number;

}
