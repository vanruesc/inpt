import { KeyCode } from "./enums/KeyCode.js";
import { PointerButton } from "./enums/PointerButton.js";
import { GamepadInput } from "./GamepadInput.js";

/**
 * A keyboard key, pointer button, or gamepad button that can change state directly.
 *
 * @internal
 */

export type PhysicalInput = KeyCode | PointerButton | GamepadInput;
