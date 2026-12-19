import { GamepadButton } from "./enums/GamepadButton.js";

/**
 * A standard gamepad button and its source namespace, such as `gamepad:South`.
 *
 * @group Core
 */

export type GamepadInput = `${string}:${GamepadButton}`;
