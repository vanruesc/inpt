import { KeyCode } from "../../inputs/enums/KeyCode.js";
import { Modifier } from "../../inputs/enums/Modifier.js";
import { HoldBinding } from "./HoldBinding.js";
import { PressBinding } from "./PressBinding.js";
import { ReleaseBinding } from "./ReleaseBinding.js";

/**
 * A binding triggered by a key or modifier.
 *
 * @group Settings
 */

export type KeyboardBinding = (
	HoldBinding<KeyCode | Modifier> |
	PressBinding<KeyCode | Modifier> |
	ReleaseBinding<KeyCode | Modifier>
);
