import type { HandledInputEvent } from "./HandledInputEvent.js";
import type { WheelDelta } from "./WheelDelta.js";

/**
 * A wheel sample before either axis is matched to an action.
 * When a match sets `handled` to true, the source can suppress the native wheel event.
 *
 * @group Events
 */

export interface WheelInputEvent extends HandledInputEvent<"wheel">, WheelDelta {}
