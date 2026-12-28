import type { KeyCode } from "../../inputs/enums/KeyCode.js";
import type { Modifier } from "../../inputs/enums/Modifier.js";
import type { GamepadInput } from "../../inputs/GamepadInput.js";
import type { Input } from "../../inputs/Input.js";
import type { BindingBase } from "./BindingBase.js";

/**
 * Controls that support a release trigger.
 *
 * @group Settings
 */

export type ReleaseInput = KeyCode | Modifier | GamepadInput;

/**
 * Triggers when the last owner releases a held key, modifier, or namespaced button.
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
