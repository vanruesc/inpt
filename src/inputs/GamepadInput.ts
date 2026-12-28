import { GamepadButton } from "./enums/GamepadButton.js";

/**
 * A namespaced button using a standard {@link GamepadButton} name, such as `gamepad:South` or `touch:South`.
 *
 * @group Inputs
 */

export type GamepadInput = `${string}:${GamepadButton}`;
