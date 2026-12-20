import type { Binding } from "../Binding.js";
import type { RegisteredBinding } from "./RegisteredBinding.js";
import { RegisteredAnalogBinding } from "./RegisteredAnalogBinding.js";
import { RegisteredClickBinding } from "./RegisteredClickBinding.js";
import { RegisteredHoldBinding } from "./RegisteredHoldBinding.js";
import { RegisteredOrderedHoldBinding } from "./RegisteredOrderedHoldBinding.js";
import { RegisteredPinchBinding } from "./RegisteredPinchBinding.js";
import { RegisteredPressBinding } from "./RegisteredPressBinding.js";
import { RegisteredReleaseBinding } from "./RegisteredReleaseBinding.js";
import { RegisteredRotateBinding } from "./RegisteredRotateBinding.js";
import { RegisteredSequenceBinding } from "./RegisteredSequenceBinding.js";
import { RegisteredTapBinding } from "./RegisteredTapBinding.js";
import { RegisteredWheelBinding } from "./RegisteredWheelBinding.js";

/**
 * Constructs the registry entry for a plain binding declaration.
 *
 * @param binding - The declaration from the caller or serialized settings.
 * @return The prepared binding.
 * @throws {TypeError} If the binding kind is unsupported.
 * @internal
 */

export function createRegisteredBinding(binding: Binding): RegisteredBinding {

	switch(binding.kind) {

		case "hold":
			return new RegisteredHoldBinding(binding);

		case "orderedHold":
			return new RegisteredOrderedHoldBinding(binding);

		case "press":
			return new RegisteredPressBinding(binding);

		case "release":
			return new RegisteredReleaseBinding(binding);

		case "sequence":
			return new RegisteredSequenceBinding(binding);

		case "analog":
			return new RegisteredAnalogBinding(binding);

		case "wheel":
			return new RegisteredWheelBinding(binding);

		case "click":
			return new RegisteredClickBinding(binding);

		case "tap":
			return new RegisteredTapBinding(binding);

		case "pinch":
			return new RegisteredPinchBinding(binding);

		case "rotate":
			return new RegisteredRotateBinding(binding);

		default:
			throw new TypeError("Invalid binding kind");

	}

}
