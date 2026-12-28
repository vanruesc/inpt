import { KeyCode } from "./enums/KeyCode.js";
import { PointerButton } from "./enums/PointerButton.js";
import { GamepadInput } from "./GamepadInput.js";

/**
 * A digital control a source can report. Use a keyboard code, a pointer button, or a namespaced button such as
 * `touch:South`. Report a specific modifier key such as `ShiftLeft` to update the corresponding generic modifier.
 *
 * @group Inputs
 */

export type PhysicalInput = KeyCode | PointerButton | GamepadInput;
