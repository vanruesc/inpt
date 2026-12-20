import type { GamepadAnalogControl } from "./enums/GamepadAnalogControl.js";

/**
 * A standard analog control with its source namespace, such as `gamepad:LeftStick`.
 *
 * @group Core
 */

export type GamepadAnalogInput = `${string}:${GamepadAnalogControl}`;
