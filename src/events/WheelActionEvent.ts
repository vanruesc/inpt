import type { ActionEvent } from "./ActionEvent.js";
import type { WheelDelta } from "./WheelDelta.js";

/**
 * A wheel update for a matching action. When both axes match the same action, it receives both deltas together.
 * The delta for any axis that did not match the action is zero.
 *
 * @group Events
 */

export interface WheelActionEvent extends ActionEvent<"wheel">, WheelDelta {}
