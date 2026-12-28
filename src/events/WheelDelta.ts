import type { WheelDeltaMode } from "../inputs/enums/WheelDeltaMode.js";

/**
 * Signed wheel scroll deltas in the browser's original unit.
 *
 * @group Events
 */

export interface WheelDelta {

	/**
	 * The signed horizontal scroll delta.
	 */

	readonly deltaX: number;

	/**
	 * The signed vertical scroll delta.
	 */

	readonly deltaY: number;

	/**
	 * The unit of both deltas.
	 */

	readonly deltaMode: WheelDeltaMode;

}
