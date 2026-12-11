import { Input } from "../../core/Input.js";
import { SourceInput } from "../../core/SourceInput.js";
import { KeyCode } from "../../core/enums/KeyCode.js";
import { Modifier } from "../../core/enums/Modifier.js";
import { BindingBase } from "./BindingBase.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * Triggers when a held keyboard or input source control is released.
 * The action fires after the manager updates held actions for that release.
 *
 * @group Settings
 */

export interface ReleaseBinding extends BindingBase<"release"> {

	/**
	 * The key or source control to release. Generic modifiers match when the last held side is released.
	 */

	readonly input: KeyCode | Modifier | SourceInput;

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
