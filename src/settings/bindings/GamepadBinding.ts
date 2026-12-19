import { GamepadInput } from "../../inputs/GamepadInput.js";
import { HoldBinding } from "./HoldBinding.js";
import { PressBinding } from "./PressBinding.js";
import { ReleaseBinding } from "./ReleaseBinding.js";

/**
 * A binding triggered by a standard gamepad button.
 *
 * @group Settings
 */

export type GamepadBinding = HoldBinding<GamepadInput> | PressBinding<GamepadInput> | ReleaseBinding<GamepadInput>;
