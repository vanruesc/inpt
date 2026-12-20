import type { WheelDeltaMode } from "../inputs/enums/WheelDeltaMode.js";
import type { ActionEvent } from "./ActionEvent.js";

/**
 * A wheel update for a matching action. When both axes match the same action, it receives both deltas together.
 *
 * @group Events
 */

export interface WheelEvent extends ActionEvent<"wheel"> {

	/**
	 * The signed horizontal delta, or zero when the horizontal direction did not match this action.
	 */

	readonly deltaX: number;

	/**
	 * The signed vertical delta, or zero when the vertical direction did not match this action.
	 */

	readonly deltaY: number;

	/**
	 * The browser's original unit for both deltas.
	 */

	readonly deltaMode: WheelDeltaMode;

}
