import { Input } from "../../inputs/Input.js";
import { SingleInputBindingBase } from "./SingleInputBindingBase.js";

/**
 * Activates while the primary input and its requirements are held in any order.
 * Pressing or releasing a required input can switch the matching action during a hold.
 *
 * @typeParam TInput - The primary control type.
 * @group Settings
 */

export type HoldBinding<TInput extends Input = Input> = SingleInputBindingBase<"hold", TInput>;
