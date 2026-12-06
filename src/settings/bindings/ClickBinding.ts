import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Triggers on a completed primary mouse click.
 *
 * @group Settings
 */

export interface ClickBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "click";

	/**
	 * The number of consecutive clicks in the browser's native click sequence.
	 *
	 * @defaultValue 1
	 */

	readonly count?: number;

	/**
	 * Uses {@link PointerSettings#multiClickInterval} to wait when a higher click count is bound.
	 * By default, each matching count can trigger immediately.
	 *
	 * @defaultValue false
	 */

	readonly exclusive?: boolean;

	/**
	 * Inputs that must be held when the click completes.
	 */

	readonly requires?: readonly Input[];

}
