import { ClickTapBindingBase } from "./ClickTapBindingBase.js";

/**
 * Triggers on a completed primary mouse click.
 * The click count comes from the browser's native click sequence.
 *
 * @group Settings
 */

export interface ClickBinding extends ClickTapBindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "click";

}
