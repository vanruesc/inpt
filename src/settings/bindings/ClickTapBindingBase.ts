import { Input } from "../../inputs/Input.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Shared fields for click and tap bindings.
 *
 * @typeParam TKind - The type of the binding's kind.
 * @group Settings
 */

export interface ClickTapBindingBase<TKind extends string = string> extends BindingBase<TKind> {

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

/**
 * Applies the count and exclusivity defaults shared by click and tap bindings.
 *
 * @param binding - The click or tap declaration.
 * @return The count and exclusivity to use for matching.
 * @internal
 */

export function getClickTapOptions(binding: ClickTapBindingBase): { count: number; exclusive: boolean } {

	return { count: binding.count ?? 1, exclusive: binding.exclusive ?? false };

}
