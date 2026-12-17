import { OrderedInputsBindingBase } from "./OrderedInputsBindingBase.js";

/**
 * Activates after the inputs are pressed in order and while they all remain held.
 * The last input is the primary one. Unrelated presses can occur between the required inputs.
 *
 * @group Settings
 */

export type OrderedHoldBinding = OrderedInputsBindingBase<"orderedHold">;
