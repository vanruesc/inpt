import type { KeyCode } from "../../core/enums/KeyCode.js";
import type { Modifier } from "../../core/enums/Modifier.js";
import type { GamepadInput } from "../../core/GamepadInput.js";
import type { Input } from "../../core/Input.js";
import type { BindingBase } from "./BindingBase.js";

/**
 * Controls that support a release trigger.
 *
 * @group Settings
 */

export type ReleaseInput = KeyCode | Modifier | GamepadInput;

/**
 * Triggers when a held key, modifier, or gamepad button is released.
 * The action fires after the manager updates held actions for that release.
 *
 * @typeParam TInput - The control that can trigger the binding.
 * @group Settings
 */

export interface ReleaseBinding<TInput extends ReleaseInput = ReleaseInput> extends BindingBase<"release"> {

	/**
	 * The control to release. Generic modifiers match when the last held side is released.
	 */

	readonly input: TInput;

	/**
	 * Other inputs that must remain held after the input is released.
	 */

	readonly requires?: readonly Input[];

}
