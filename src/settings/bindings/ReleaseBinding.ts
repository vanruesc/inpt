import { Input } from "../../core/Input.js";
import { GamepadInput } from "../../core/GamepadInput.js";
import { KeyCode } from "../../core/enums/KeyCode.js";
import { Modifier } from "../../core/enums/Modifier.js";
import { BindingBase } from "./BindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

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

/**
 * A release binding with normalized held requirements.
 *
 * @internal
 */

export class RegisteredReleaseBinding extends RegisteredBinding {

	/**
	 * Prepares a release declaration for matching.
	 *
	 * @param binding - The release declaration.
	 */

	constructor(binding: ReleaseBinding) {

		const { action, kind, input, priority } = binding;
		const requires = RegisteredBinding.normalizeRequirements(binding.requires);

		super({ action, kind, input, requires, priority });

	}

}
