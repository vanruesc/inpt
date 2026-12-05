import { Input } from "../../core/Input.js";

/**
 * A held rotation gesture.
 *
 * @group Settings
 */

export interface RotateInput {

	/**
	 * The binding type.
	 */

	readonly type: "rotate";

	/**
	 * The minimum number of non-mouse pointers that must be down, at least three.
	 *
	 * @defaultValue 3
	 */

	readonly pointers?: number;

	/**
	 * The maximum number of non-mouse pointers that may be down. Omit for no upper bound.
	 */

	readonly maxPointers?: number;

	/**
	 * Additional inputs that must be held.
	 */

	readonly requires?: readonly Input[];

}
