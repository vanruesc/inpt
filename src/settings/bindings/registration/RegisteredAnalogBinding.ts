import { GamepadAnalogControl } from "../../../inputs/enums/GamepadAnalogControl.js";
import type { AnalogBinding } from "../AnalogBinding.js";
import { RegisteredBinding } from "./RegisteredBinding.js";

/**
 * Standard control names accepted when registering or loading analog bindings.
 */

const analogControls: ReadonlySet<string> = /* @__PURE__ */ new Set(
	/* @__PURE__ */ Object.values(GamepadAnalogControl)
);

/**
 * A gamepad analog binding with a validated control and normalized requirements.
 *
 * @internal
 */

export class RegisteredAnalogBinding extends RegisteredBinding {

	/**
	 * Prepares an analog declaration for matching.
	 *
	 * @param binding - The analog declaration.
	 * @throws {TypeError} If the input is not a namespaced analog control.
	 */

	constructor(binding: AnalogBinding) {

		const { action, kind, input, priority } = binding;
		const [namespace, control, extra] = typeof input === "string" ? input.split(":") : [];

		if(!namespace || extra !== undefined || !analogControls.has(control)) {

			throw new TypeError("Invalid gamepad analog input");

		}

		const requires = RegisteredBinding.normalizeRequirements(binding.requires);
		super({ action, kind, input, requires, priority });

	}

}
