import type { GamepadAnalogInput } from "../inputs/GamepadAnalogInput.js";
import type { ActionEvent } from "./ActionEvent.js";
import type { GamepadStickValue } from "./GamepadStickValue.js";

/**
 * A change in the absolute value of a bound gamepad control.
 *
 * @group Events
 */

export interface AnalogEvent extends ActionEvent<"analog"> {

	/**
	 * The namespaced control that contributed the value.
	 */

	readonly input: GamepadAnalogInput;

	/**
	 * The stick position or trigger travel from 0 to 1, after the dead zone.
	 */

	readonly value: GamepadStickValue | number;

}
