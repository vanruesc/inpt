import { Input } from "../../core/Input.js";
import { WheelRotation } from "../../enums/WheelRotation.js";

/**
 * A trigger that fires on a wheel rotation.
 *
 * @group Settings
 */

export interface WheelInput {

	/**
	 * The binding type.
	 */

	readonly type: "trigger";

	/**
	 * The triggering event.
	 */

	readonly event: "wheel";

	/**
	 * The direction of the wheel rotation.
	 */

	readonly rotation: WheelRotation;

	/**
	 * Inputs that must be held when the wheel rotates.
	 */

	readonly requires?: readonly Input[];

}
