import { ClickTapBindingBase } from "./ClickTapBindingBase.js";

/**
 * Triggers on a completed primary mouse click.
 * The click count comes from the browser's native click sequence.
 *
 * @group Settings
 */

export type ClickBinding = ClickTapBindingBase<"click">;
