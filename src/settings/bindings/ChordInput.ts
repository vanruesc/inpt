import { Input } from "../../core/Input.js";

/**
 * A chord whose inputs can be pressed in any order.
 *
 * @group Settings
 */

export interface ChordInput {

	/**
	 * The binding type.
	 */

	readonly type: "chord";

	/**
	 * The input on which this binding competes with other held bindings.
	 */

	readonly primary: Input;

	/**
	 * Additional inputs that must be held.
	 */

	readonly requires: readonly Input[];

}
