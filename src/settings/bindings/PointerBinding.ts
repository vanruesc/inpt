import { PointerButton } from "../../inputs/enums/PointerButton.js";
import { ClickBinding } from "./ClickBinding.js";
import { HoldBinding } from "./HoldBinding.js";
import { PinchBinding } from "./PinchBinding.js";
import { PressBinding } from "./PressBinding.js";
import { RotateBinding } from "./RotateBinding.js";
import { TapBinding } from "./TapBinding.js";
import { WheelBinding } from "./WheelBinding.js";

/**
 * A binding triggered by a pointer button, wheel or gesture.
 *
 * @group Settings
 */

export type PointerBinding = (
	HoldBinding<PointerButton> |
	PressBinding<PointerButton> |
	WheelBinding |
	ClickBinding |
	TapBinding |
	PinchBinding |
	RotateBinding
);
