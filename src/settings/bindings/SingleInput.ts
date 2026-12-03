import { Input } from "../../core/Input.js";

/**
 * A single held input.
 *
 * @group Settings
 */

export interface SingleInput {

	/**
	 * The binding type.
	 */

	readonly type: "input";

	/**
	 * The primary input.
	 */

	readonly input: Input;

}
