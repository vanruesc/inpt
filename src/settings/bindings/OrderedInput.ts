import { Input } from "../../core/Input.js";

/**
 * A series of at least two inputs that must be pressed in order and remain held.
 *
 * @group Settings
 */

export interface OrderedInput {

	/**
	 * The binding type.
	 */

	readonly type: "hold";

	/**
	 * The ordered inputs. The last input is the primary one.
	 */

	readonly inputs: readonly [Input, Input, ...Input[]];

}
