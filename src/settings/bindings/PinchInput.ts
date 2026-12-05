import { Input } from "../../core/Input.js";

/**
 * A held pinch gesture.
 *
 * @group Settings
 */

export interface PinchInput {

	/**
	 * The binding type.
	 */

	readonly type: "pinch";

	/**
	 * The minimum number of non-mouse pointers that must be down, at least two.
	 *
	 * @defaultValue 2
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
