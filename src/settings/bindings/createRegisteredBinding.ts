import { Binding } from "./Binding.js";
import { RegisteredClickBinding } from "./ClickBinding.js";
import { RegisteredHoldBinding } from "./HoldBinding.js";
import { RegisteredOrderedHoldBinding } from "./OrderedHoldBinding.js";
import { RegisteredPinchBinding } from "./PinchBinding.js";
import { RegisteredPressBinding } from "./PressBinding.js";
import { RegisteredBinding } from "./RegisteredBinding.js";
import { RegisteredReleaseBinding } from "./ReleaseBinding.js";
import { RegisteredRotateBinding } from "./RotateBinding.js";
import { RegisteredSequenceBinding } from "./SequenceBinding.js";
import { RegisteredTapBinding } from "./TapBinding.js";
import { RegisteredWheelBinding } from "./WheelBinding.js";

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
