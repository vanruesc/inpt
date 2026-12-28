import type { ActionEvent } from "./ActionEvent.js";

/**
 * A rotation update for the matching rotate binding.
 *
 * @group Events
 */

export interface RotateActionEvent extends ActionEvent<"rotate"> {

	/**
	 * The signed change in angle in radians. Clockwise rotation is positive.
	 */

	rotation: number;

}
