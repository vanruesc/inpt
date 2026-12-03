/**
 * A series of taps from the same pointer type.
 *
 * @internal
 */

export interface TapSeries {

	/**
	 * The most recent completed tap.
	 */

	event: PointerEvent;

	/**
	 * The number of consecutive taps.
	 */

	count: number;

}
