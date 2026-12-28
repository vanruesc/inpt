import type { GamepadAnalogInput } from "../inputs/GamepadAnalogInput.js";

/**
 * The filtered value of a gamepad stick or trigger.
 *
 * @group Events
 */

export interface AnalogSample {

	/**
	 * The namespaced control that produced the value.
	 */

	readonly input: GamepadAnalogInput;

	/**
	 * The analog value. Neutral is `{ x: 0, y: 0 }` for sticks and `0` for triggers.
	 */

	readonly value: { x: number; y: number } | number;

}
