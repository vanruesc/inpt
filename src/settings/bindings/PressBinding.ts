import { Input } from "../../inputs/Input.js";
import { SingleInputBindingBase } from "./SingleInputBindingBase.js";

/**
 * Triggers on a fresh press of the primary input.
 * Required inputs must already be held when the primary input goes down.
 *
 * @typeParam TInput - The primary control type.
 * @group Settings
 */

export type PressBinding<TInput extends Input = Input> = SingleInputBindingBase<"press", TInput>;
