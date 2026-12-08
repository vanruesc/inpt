import { SingleInputBindingBase } from "./SingleInputBindingBase.js";

/**
 * Triggers on a fresh press of the primary input.
 * Required inputs must already be held when the primary input goes down.
 *
 * @group Settings
 */

export interface PressBinding extends SingleInputBindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "press";

}
