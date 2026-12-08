import { Input } from "../../core/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Shared fields for click and tap bindings.
 *
 * @group Settings
 */

export interface ClickTapBindingBase extends BindingBase {

	/**
	 * The number of consecutive clicks or taps required to match.
	 *
	 * @defaultValue 1
	 */

	readonly count?: number;

	/**
	 * Uses {@link PointerSettings#multiClickInterval} as the wait interval when a higher count is bound for the same
	 * series. By default, each matching count can trigger immediately.
	 *
	 * @defaultValue false
	 */

	readonly exclusive?: boolean;

	/**
	 * Inputs that must be held when the click or tap completes.
	 */

	readonly requires?: readonly Input[];

}
