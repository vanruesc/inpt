import type { ActionEvent } from "./ActionEvent.js";
import type { AnalogSample } from "./AnalogSample.js";

/**
 * A change in the absolute value of a bound gamepad control.
 *
 * @group Events
 */

export interface AnalogActionEvent extends ActionEvent<"analog">, AnalogSample {}
