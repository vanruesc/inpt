import { ClientPosition } from "./ClientPosition.js";

/**
 * A series of taps from the same pointer type.
 *
 * @internal
 */

export class TapSeries implements ClientPosition {

	/**
	 * The latest release centroid along the X-axis in viewport CSS pixels.
	 */

	readonly clientX: number;

	/**
	 * The latest release centroid along the Y-axis in viewport CSS pixels.
	 */

	readonly clientY: number;

	/**
	 * The time of the latest tap's final release.
	 */

	readonly timeStamp: number;

	/**
	 * The number of simultaneous contacts in each tap.
	 */

	readonly pointers: number;

	/**
	 * The number of consecutive taps.
	 */

	count: number;

	/**
	 * Records a completed tap with an initial series count of one.
	 *
	 * @param clientX - The horizontal release centroid in viewport CSS pixels.
	 * @param clientY - The vertical release centroid in viewport CSS pixels.
	 * @param timeStamp - The time of the final release.
	 * @param pointers - The number of simultaneous contacts in the tap.
	 */

	constructor(clientX: number, clientY: number, timeStamp: number, pointers: number) {

		this.clientX = clientX;
		this.clientY = clientY;
		this.timeStamp = timeStamp;
		this.pointers = pointers;
		this.count = 1;

	}

}
