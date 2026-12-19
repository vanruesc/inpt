import type { WheelRotation } from "../../inputs/enums/WheelRotation.js";
import type { Input } from "../../inputs/Input.js";
import type { BindingBase } from "./BindingBase.js";

/**
 * Triggers when the wheel scrolls in the configured direction.
 * Diagonal scrolls match the vertical and horizontal directions independently, in that order.
 * If both directions match the same action, it fires once. A match consumes the entire wheel event.
 *
 * @group Settings
 */

export interface WheelBinding extends BindingBase<"wheel"> {

	/**
	 * The scroll direction. Registration and JSON loading reject values outside these four directions.
	 */

	readonly rotation: WheelRotation;

	/**
	 * Inputs that must be held when the wheel rotates.
	 */

	readonly requires?: readonly Input[];

}
