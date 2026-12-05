import { ClickBinding } from "./bindings/ClickBinding.js";
import { HoldBinding } from "./bindings/HoldBinding.js";
import { OrderedHoldBinding } from "./bindings/OrderedHoldBinding.js";
import { PinchBinding } from "./bindings/PinchBinding.js";
import { PressBinding } from "./bindings/PressBinding.js";
import { ReleaseBinding } from "./bindings/ReleaseBinding.js";
import { RotateBinding } from "./bindings/RotateBinding.js";
import { SequenceBinding } from "./bindings/SequenceBinding.js";
import { TapBinding } from "./bindings/TapBinding.js";
import { WheelBinding } from "./bindings/WheelBinding.js";

/**
 * Declares when an action is active or what triggers it.
 *
 * @group Settings
 */

export type Binding = (
	HoldBinding |
	OrderedHoldBinding |
	PressBinding |
	ReleaseBinding |
	SequenceBinding |
	WheelBinding |
	ClickBinding |
	TapBinding |
	PinchBinding |
	RotateBinding
);
