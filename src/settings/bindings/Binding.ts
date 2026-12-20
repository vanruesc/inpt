import { AnalogBinding } from "./AnalogBinding.js";
import { ClickBinding } from "./ClickBinding.js";
import { HoldBinding } from "./HoldBinding.js";
import { OrderedHoldBinding } from "./OrderedHoldBinding.js";
import { PinchBinding } from "./PinchBinding.js";
import { PressBinding } from "./PressBinding.js";
import { ReleaseBinding } from "./ReleaseBinding.js";
import { RotateBinding } from "./RotateBinding.js";
import { SequenceBinding } from "./SequenceBinding.js";
import { TapBinding } from "./TapBinding.js";
import { WheelBinding } from "./WheelBinding.js";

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
	AnalogBinding |
	WheelBinding |
	ClickBinding |
	TapBinding |
	PinchBinding |
	RotateBinding
);
