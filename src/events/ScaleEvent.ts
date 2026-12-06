import { ActionEvent } from "./ActionEvent.js";

/**
 * A scale update for the matching pinch binding.
 *
 * @group Events
 */

export interface ScaleEvent extends ActionEvent<"scale"> {

	/**
	 * The ratio of current to previous mean distance between pairs of eligible pointers.
	 */

	scale: number;

}
