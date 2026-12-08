import { SingleInputBindingBase } from "./SingleInputBindingBase.js";

/**
 * Activates while the primary input and its requirements are held in any order.
 * Pressing or releasing a required input can switch the matching action during a hold.
 *
 * @group Settings
 */

export interface HoldBinding extends SingleInputBindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "hold";

}
