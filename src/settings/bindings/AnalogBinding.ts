import type { GamepadAnalogInput } from "../../inputs/GamepadAnalogInput.js";
import type { Input } from "../../inputs/Input.js";
import type { BindingBase } from "./BindingBase.js";

/**
 * Reports changes to the absolute value of a gamepad stick or trigger. The winning binding is evaluated on each
 * poll. When a control stops contributing to its previous action, that action receives a neutral value.
 *
 * @group Settings
 */

export interface AnalogBinding extends BindingBase<"analog"> {

	/**
	 * The namespaced analog control.
	 */

	readonly input: GamepadAnalogInput;

	/**
	 * Additional inputs that must be held to match.
	 */

	readonly requires?: readonly Input[];

}
