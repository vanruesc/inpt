import { Input } from "../../core/Input.js";

/**
 * A trigger that fires on a fresh press of its primary input.
 *
 * @group Settings
 */

export interface PressInput {

	/**
	 * The binding type.
	 */

	readonly type: "trigger";

	/**
	 * The triggering event.
	 */

	readonly event: "press";

	/**
	 * The primary input.
	 */

	readonly input: Input;

	/**
	 * Additional inputs that must already be held.
	 */

	readonly requires?: readonly Input[];

}
