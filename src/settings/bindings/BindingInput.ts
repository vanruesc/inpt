import { ChordInput } from "./ChordInput.js";
import { ClickInput } from "./ClickInput.js";
import { OrderedInput } from "./OrderedInput.js";
import { PinchInput } from "./PinchInput.js";
import { PressInput } from "./PressInput.js";
import { RotateInput } from "./RotateInput.js";
import { SequenceInput } from "./SequenceInput.js";
import { SingleInput } from "./SingleInput.js";
import { WheelInput } from "./WheelInput.js";

/**
 * A held binding or a one-shot trigger.
 *
 * @group Settings
 */

export type BindingInput = (
	SingleInput |
	ChordInput |
	OrderedInput |
	PinchInput |
	RotateInput |
	PressInput |
	SequenceInput |
	WheelInput |
	ClickInput
);
