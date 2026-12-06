import { Input } from "../../core/Input.js";
import { WheelRotation } from "../../enums/WheelRotation.js";
import { BindingBase } from "./BindingBase.js";

/**
 * Triggers when the wheel scrolls in the configured direction.
 * On diagonal scrolls, a nonzero vertical delta takes precedence.
 *
 * @group Settings
 */

export interface WheelBinding extends BindingBase {

	/**
	 * The binding kind.
	 */

	readonly kind: "wheel";

	/**
	 * The direction of the wheel rotation.
	 */

	readonly rotation: WheelRotation;

	/**
	 * Inputs that must be held when the wheel rotates.
	 */

	readonly requires?: readonly Input[];

}
