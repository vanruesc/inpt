import { KeyCode } from "./enums/KeyCode.js";
import { Modifier } from "./enums/Modifier.js";
import { PointerButton } from "./enums/PointerButton.js";
import { GamepadInput } from "./GamepadInput.js";

/**
 * A key, generic modifier, pointer button, or namespaced button used in a binding.
 *
 * @group Inputs
 */

export type Input = KeyCode | Modifier | PointerButton | GamepadInput;
